// Simplified Chinese UI strings: the rows of planks that stand for a workload's pods.
import type { Messages } from "..";

export const planks: Messages["planks"] = {
  ready: "就绪",
  starting: "启动中",
  waiting: "等待节点",
  failed: "异常",
  separator: "，",
  group: "{count} 个{state}",
  groupOld: "{count} 个{state}（旧版本）",
  missing: "{count} 个还没有创建",
  none: "没有 Pod",
  pod: "{name}：{state}",
  each: "每块 {count} 个 Pod",
  reasonCount: "{reason}（{count} 个）",
  updated: "已更新 {count} / {total}",
  startingCount: "{count} 个启动中",
  legend: {
    current: "当前版本",
    old: "旧版本",
    starting: "启动中",
    waiting: "等待节点",
    failed: "异常",
  },
};
