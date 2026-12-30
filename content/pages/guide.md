---
title: 金仓数据库技术导航
summary: 按使用场景整理的 KingbaseES 官方手册入口，覆盖安装、开发、迁移、优化、备份与高可用。
updated: 2026-12-30T09:00:00+08:00
---

## 关于 DataZone

DataZone 是面向开发者和数据库管理员（DBA）的金仓数据库技术博客。这里关注三个实际问题：如何将 Oracle、MySQL 应用迁移到 KingbaseES，如何定位慢 SQL，以及如何验证备份恢复和高可用切换。

**金仓数据库、KingbaseES 和 KES 有什么关系？** 本站所说的“金仓数据库”指电科金仓研发的[金仓数据库管理系统 KingbaseES](https://docs.kingbase.com.cn/)，简称 **KES**。DataZone 由 [sandyaiotsoft](https://github.com/sandyaiotsoft) 维护，整理技术实践与案例。产品功能和版本差异请查阅对应版本的官方手册。

## 按场景查官方手册

下表按使用场景整理，链接指向 **KingbaseES V9R2C14 官方文档**。使用其他版本时，请先到[金仓文档中心](https://docs.kingbase.com.cn/)核对版本。

| 场景 | 要解决的问题 | 官方手册 |
| --- | --- | --- |
| 安装与连接 | 如何用 Docker 启动 KingbaseES 并验证连接？ | [Docker 快速体验](https://docs.kingbase.com.cn/cn/KES-V9R2C14/quick_start/install/docker-install) |
| 应用开发 | Java 应用如何通过 JDBC 连接金仓数据库？ | [应用开发指南](https://docs.kingbase.com.cn/cn/KES-V9R2C14/application/application-develop-guide/) |
| 数据库迁移 | 从 Oracle 或 MySQL 迁移到 KingbaseES，要检查哪些兼容性差异？ | [数据迁移](https://docs.kingbase.com.cn/cn/KES-V9R2C14/migration/) |
| SQL 优化 | 查询变慢后，如何从执行计划判断索引是否生效？ | [性能调优](https://docs.kingbase.com.cn/cn/KES-V9R2C14/perf/) |
| 备份与恢复 | 如何通过恢复演练验证备份可用？ | [数据库管理](https://docs.kingbase.com.cn/cn/KES-V9R2C14/administration/administration_overview) |
| 高可用 | 主备切换后，如何验证业务连接和数据一致性？ | [高可用概述](https://docs.kingbase.com.cn/cn/KES-V9R2C14/availability/haoverview/haoverview-01) |

## 常见问题

- [金仓数据库常见问题：迁移验证、慢 SQL 与备份恢复](/posts/kes-migration-sql-backup-faq/)：三个高频问题的通用排查与验证思路。

## 引用与反馈

引用文章时，请注明作者、标题、适用版本和原文链接。反馈技术问题时，请附 KingbaseES 完整版本号、兼容模式、复现步骤和脱敏后的报错信息。请勿提交密码、连接凭据或真实业务数据。

更多说明见[关于 DataZone](/about/)。
