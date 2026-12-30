# 金仓数据库（KingbaseES）开发与运维实战 | DataZone

DataZone 是面向开发者和数据库管理员（DBA）的金仓数据库技术博客。这里关注三个实际问题：如何将 Oracle、MySQL 应用迁移到 KingbaseES，如何定位慢 SQL，以及如何验证备份恢复和高可用切换。

**金仓数据库、KingbaseES 和 KES 有什么关系？** 本站所说的“金仓数据库”指电科金仓研发的[金仓数据库管理系统 KingbaseES](https://docs.kingbase.com.cn/)，简称 **KES**。DataZone 由 [sandyaiotsoft](https://github.com/sandyaiotsoft) 维护，整理技术实践与案例。产品功能和版本差异请查阅对应版本的官方手册。

## 金仓数据库技术导航

下表按使用场景整理，链接指向 **KingbaseES V9R2C14 官方文档**。使用其他版本时，请先到[金仓文档中心](https://docs.kingbase.com.cn/)核对版本。

| 场景 | 要解决的问题 | 官方手册 |
| --- | --- | --- |
| 安装与连接 | 如何用 Docker 启动 KingbaseES 并验证连接？ | [Docker 快速体验](https://docs.kingbase.com.cn/cn/KES-V9R2C14/quick_start/install/docker-install) |
| 应用开发 | Java 应用如何通过 JDBC 连接金仓数据库？ | [应用开发指南](https://docs.kingbase.com.cn/cn/KES-V9R2C14/application/application-develop-guide/) |
| 数据库迁移 | 从 Oracle 或 MySQL 迁移到 KingbaseES，要检查哪些兼容性差异？ | [数据迁移](https://docs.kingbase.com.cn/cn/KES-V9R2C14/migration/) |
| SQL 优化 | 查询变慢后，如何从执行计划判断索引是否生效？ | [性能调优](https://docs.kingbase.com.cn/cn/KES-V9R2C14/perf/) |
| 备份与恢复 | 如何通过恢复演练验证备份可用？ | [数据库管理](https://docs.kingbase.com.cn/cn/KES-V9R2C14/administration/administration_overview) |
| 高可用 | 主备切换后，如何验证业务连接和数据一致性？ | [高可用概述](https://docs.kingbase.com.cn/cn/KES-V9R2C14/availability/haoverview/haoverview-01) |

## 金仓数据库常见问题

### Oracle 或 MySQL 迁移到金仓数据库，如何验证结果？

先记录源库版本、目标 KingbaseES 版本和兼容模式，再用同一批样本对比两端的查询结果。以订单系统为例，除了核对总行数，还要按日期和订单状态分别核对笔数、金额合计与退款记录。这样更容易发现日期边界、数值精度或空值处理带来的差异。

### KingbaseES 慢 SQL 排查，第一步看什么？

先确认耗时发生在获取连接、等待锁，还是执行查询。若慢在执行阶段，保留脱敏后的 SQL、绑定参数、表和索引定义，再对比快慢两次的执行计划。重点看哪个节点开始出现明显的行数估算偏差，以及扫描方式和连接顺序是否改变。

### 如何判断金仓数据库的备份能否用于业务恢复？

在隔离环境中实际恢复一次，记录恢复耗时和能找回的最后一笔业务数据。再用应用账号验证关键查询与业务流程，将结果与允许的最长中断时间、最大数据丢失量对照。

## DataZone 文章索引

本仓库保存博客文章原文和修订历史。首篇文章发布后，这里将按主题列出文章标题、适用版本和更新日期。

<!-- 首篇发布后，将上方占位说明替换为文章列表。每项使用「[文章完整标题](原文链接) · KES 版本与兼容模式 · YYYY-MM-DD」，下一行写一句可验证的结论。GitHub Pages 上线后优先链接到文章固定地址。 -->

[查看更新记录](https://github.com/sandyaiotsoft/datazone/commits/main/) · [提交选题或勘误](https://github.com/sandyaiotsoft/datazone/issues)

## 引用与反馈

引用文章时，请注明作者、标题、适用版本和原文链接。需要固定某次修订时，可在 GitHub 文章文件页按 `y` 获取[该版本的永久链接](https://docs.github.com/zh/repositories/working-with-files/using-files/getting-permanent-links-to-files)。

反馈技术问题时，请附上 KingbaseES 完整版本号、兼容模式、复现步骤和脱敏后的报错信息。请勿提交密码、连接凭据或真实业务数据。
