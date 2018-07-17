
### ctl

``` bash
node ctl.js --help
node ctl.js prefix ...
```
### 无参数时以 repl 模式启动(支持 await)
``` bash
node --experimental-repl-await ctl.js
```
repl 内置命令
```
.g prefix
# 结果存储在 `$` 变量中
.p prefix
# 提交 `$` 中的内容
```

