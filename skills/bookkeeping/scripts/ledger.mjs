#!/usr/bin/env node
// 菜鸡Bot ledger: import Alipay / WeChat Pay official bill exports (CSV) into a
// JSONL ledger with dedupe, and print monthly reports.
//
// Usage:
//   node ledger.mjs import <bill.csv> [--ledger <dir>]
//   node ledger.mjs report [YYYY-MM] [--ledger <dir>]
//   node ledger.mjs self-test
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const DEFAULT_LEDGER_DIR = path.join(
  process.env.OPENCLAW_STATE_DIR || path.join(os.homedir(), ".openclaw"),
  "ledger",
);

const CATEGORY_RULES = [
  ["餐饮", /餐|饭|食|美团|饿了么|麦当劳|肯德基|瑞幸|星巴克|coffee|奶茶|外卖/i],
  ["交通", /滴滴|出行|地铁|公交|打车|高铁|12306|航空|机票|加油|停车/i],
  ["购物", /淘宝|天猫|京东|拼多多|超市|便利店|商城|旗舰店/i],
  ["订阅/数字", /会员|订阅|App|Steam|Apple|云|服务器|域名|API/i],
  ["居住", /房租|物业|水费|电费|燃气|宽带/i],
  ["医疗", /医院|药|诊所|体检/i],
  ["转账", /转账|红包/],
];

function categorize(record) {
  const text = `${record.counterparty} ${record.item}`;
  for (const [category, pattern] of CATEGORY_RULES) {
    if (pattern.test(text)) {
      return category;
    }
  }
  return "其他";
}

function decodeBill(buffer) {
  const utf8 = new TextDecoder("utf-8", { fatal: false }).decode(buffer);
  if (utf8.includes("微信支付") || utf8.includes("交易时间")) {
    return utf8;
  }
  try {
    const gbk = new TextDecoder("gb18030", { fatal: false }).decode(buffer);
    if (gbk.includes("支付宝") || gbk.includes("交易创建时间") || gbk.includes("交易时间")) {
      return gbk;
    }
  } catch {
    // fall through to utf8
  }
  return utf8;
}

// Minimal CSV line splitter with quoted-field support.
function splitCsvLine(line) {
  const fields = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      fields.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields.map((field) => field.trim());
}

function parseAmount(raw) {
  const value = Number.parseFloat(String(raw).replace(/[¥￥,\s]/g, ""));
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
}

/** Parse either bill format into normalized records. */
export function parseBill(text) {
  const lines = text.split(/\r?\n/);
  const headerIndex = lines.findIndex(
    (line) => line.includes("交易时间") || line.includes("交易创建时间"),
  );
  if (headerIndex === -1) {
    throw new Error("无法识别账单格式：找不到表头（交易时间/交易创建时间）");
  }
  const header = splitCsvLine(lines[headerIndex]);
  const isWeChat = lines.slice(0, headerIndex + 1).some((line) => line.includes("微信支付"));
  const source = isWeChat ? "wechat" : "alipay";
  const col = (...names) => {
    for (const name of names) {
      const index = header.findIndex((h) => h.replace(/\s/g, "").includes(name));
      if (index !== -1) {
        return index;
      }
    }
    return -1;
  };
  const timeCol = col("交易时间", "交易创建时间", "付款时间");
  const typeCol = col("交易类型", "类型");
  const otherCol = col("交易对方");
  const itemCol = col("商品名称", "商品说明", "商品");
  const dirCol = col("收/支", "收/付款类型");
  const amountCol = col("金额");
  const statusCol = col("当前状态", "交易状态");
  const idCol = col("交易单号", "交易号", "交易订单号");
  const records = [];
  for (const line of lines.slice(headerIndex + 1)) {
    if (!line.trim() || line.startsWith("----")) {
      continue;
    }
    const fields = splitCsvLine(line);
    if (fields.length < header.length - 1) {
      continue;
    }
    const amount = parseAmount(fields[amountCol]);
    const time = (fields[timeCol] ?? "").trim();
    if (amount === null || !/^\d{4}/.test(time)) {
      continue;
    }
    const direction = (fields[dirCol] ?? "").trim();
    records.push({
      id: `${source}:${(fields[idCol] ?? "").trim() || `${time}:${amount}`}`,
      source,
      time,
      type: (fields[typeCol] ?? "").trim(),
      counterparty: (fields[otherCol] ?? "").trim(),
      item: (fields[itemCol] ?? "").trim(),
      direction: direction.includes("收")
        ? "income"
        : direction.includes("支")
          ? "expense"
          : "other",
      amount,
      status: (fields[statusCol] ?? "").trim(),
    });
  }
  return records.map((record) => ({ ...record, category: categorize(record) }));
}

function ledgerPath(dir) {
  return path.join(dir, "ledger.jsonl");
}

function loadLedger(dir) {
  const file = ledgerPath(dir);
  if (!fs.existsSync(file)) {
    return [];
  }
  return fs
    .readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

export function importBill(filePath, dir) {
  const records = parseBill(decodeBill(fs.readFileSync(filePath)));
  const existing = loadLedger(dir);
  const seen = new Set(existing.map((record) => record.id));
  const fresh = records.filter((record) => !seen.has(record.id));
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(ledgerPath(dir), fresh.map((record) => `${JSON.stringify(record)}\n`).join(""));
  return { parsed: records.length, imported: fresh.length, skipped: records.length - fresh.length };
}

export function monthlyReport(month, dir) {
  const records = loadLedger(dir).filter(
    (record) => record.time.startsWith(month) && !/退款|关闭|失败/.test(record.status),
  );
  const expenses = records.filter((record) => record.direction === "expense");
  const income = records.filter((record) => record.direction === "income");
  const sum = (list) => Math.round(list.reduce((total, r) => total + r.amount, 0) * 100) / 100;
  const byCategory = {};
  for (const record of expenses) {
    byCategory[record.category] =
      Math.round(((byCategory[record.category] ?? 0) + record.amount) * 100) / 100;
  }
  const top = expenses
    .toSorted((a, b) => b.amount - a.amount)
    .slice(0, 5)
    .map((r) => ({ time: r.time, counterparty: r.counterparty, item: r.item, amount: r.amount }));
  return {
    month,
    count: records.length,
    expenseTotal: sum(expenses),
    incomeTotal: sum(income),
    byCategory,
    topExpenses: top,
  };
}

const WECHAT_FIXTURE = [
  "微信支付账单明细,,,,,,,,",
  "微信昵称：[test],,,,,,,,",
  "----------------------微信支付账单明细列表--------------------,,,,,,,,",
  "交易时间,交易类型,交易对方,商品,收/支,金额(元),支付方式,当前状态,交易单号,商户单号,备注",
  '2026-08-01 12:30:00,商户消费,瑞幸咖啡,"拿铁",支出,¥18.00,零钱,支付成功,4200001,10001,"/"',
  '2026-08-02 09:00:00,转账,张三,"/",收入,¥200.00,零钱,已存入零钱,4200002,10002,"/"',
].join("\n");

const ALIPAY_FIXTURE = [
  "支付宝交易记录明细查询",
  "账号:[test]",
  "---------------------------------交易记录明细列表------------------------------------",
  "交易号,商家订单号,交易创建时间,付款时间,最近修改时间,交易来源地,类型,交易对方,商品名称,金额（元）,收/付款类型,交易状态",
  "20260803001,order1,2026-08-03 19:00:00,2026-08-03 19:00:01,2026-08-03 19:00:02,淘宝,即时到账交易,美团,外卖订单,35.50,支出,交易成功",
  "20260804001,order2,2026-08-04 08:00:00,2026-08-04 08:00:01,2026-08-04 08:00:02,其他,转账,李四,还款,100.00,收入,交易成功",
].join("\n");

function selfTest() {
  const wechat = parseBill(WECHAT_FIXTURE);
  const alipay = parseBill(ALIPAY_FIXTURE);
  const checks = [
    [wechat.length === 2, `wechat rows: ${wechat.length}`],
    [wechat[0].amount === 18 && wechat[0].direction === "expense", "wechat expense row"],
    [wechat[0].category === "餐饮", `wechat category: ${wechat[0].category}`],
    [wechat[1].direction === "income" && wechat[1].amount === 200, "wechat income row"],
    [alipay.length === 2, `alipay rows: ${alipay.length}`],
    [alipay[0].amount === 35.5 && alipay[0].direction === "expense", "alipay expense row"],
    [alipay[1].direction === "income", "alipay income row"],
  ];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ledger-selftest-"));
  const fixtureFile = path.join(dir, "wechat.csv");
  fs.writeFileSync(fixtureFile, WECHAT_FIXTURE);
  const first = importBill(fixtureFile, dir);
  const second = importBill(fixtureFile, dir);
  checks.push([first.imported === 2, `first import: ${first.imported}`]);
  checks.push([second.imported === 0 && second.skipped === 2, "dedupe on re-import"]);
  const report = monthlyReport("2026-08", dir);
  checks.push([report.expenseTotal === 18 && report.incomeTotal === 200, "monthly totals"]);
  const failed = checks.filter(([ok]) => !ok);
  for (const [, label] of failed) {
    console.error(`FAIL: ${label}`);
  }
  console.log(failed.length === 0 ? `self-test OK (${checks.length} checks)` : "self-test FAILED");
  process.exit(failed.length === 0 ? 0 : 1);
}

const [, , command, ...args] = process.argv;
const dirFlag = args.indexOf("--ledger");
const ledgerDir = dirFlag !== -1 ? args[dirFlag + 1] : DEFAULT_LEDGER_DIR;
if (command === "import") {
  const file = args.find((arg) => !arg.startsWith("--") && arg !== ledgerDir);
  if (!file) {
    console.error("usage: ledger.mjs import <bill.csv>");
    process.exit(1);
  }
  console.log(JSON.stringify(importBill(file, ledgerDir)));
} else if (command === "report") {
  const month =
    args.find((arg) => /^\d{4}-\d{2}$/.test(arg)) ?? new Date().toISOString().slice(0, 7);
  console.log(JSON.stringify(monthlyReport(month, ledgerDir), null, 2));
} else if (command === "self-test") {
  selfTest();
} else {
  console.error("usage: ledger.mjs <import|report|self-test>");
  process.exit(1);
}
