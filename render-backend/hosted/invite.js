import { accessSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";
import { issueInvitation } from "./invitations.js";
import "dotenv/config";

// Opening HostedStore here would run the server's task recovery on live jobs.
if (process.env.ALLOW_REGISTRATION === "false") {
  throw new Error("当前已关闭邀请注册");
}
const file = path.resolve(process.env.DATA_DIR || "/data", "hosted.sqlite");
accessSync(file);
const db = new DatabaseSync(file);
try {
  db.exec("PRAGMA busy_timeout=5000");
  db.exec("BEGIN IMMEDIATE");
  if (db.prepare("SELECT 1 FROM users LIMIT 1").get()) {
    throw new Error("已有托管账号，请登录后在运行概况中选择邀请好友");
  }
  // Only the latest bootstrap code may create the first account.
  db.exec("DELETE FROM invitations");
  const { code, expiresAt } = issueInvitation(db);
  db.exec("COMMIT");
  console.log("一次性邀请码", code);
  console.log("到期时间（北京时间）", new Date(expiresAt).toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
  }));
} finally {
  db.close();
}
