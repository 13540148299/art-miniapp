# Art Miniapp

uni-app + Vue 3 + TypeScript 小程序项目。

## Scripts

```bash
npm install
npm run dev:mp-weixin
npm run build:mp-weixin
```

微信小程序输出目录为 `dist/dev/mp-weixin` 或 `dist/build/mp-weixin`。

## 真机联调接口配置

真机不能访问开发机的 `127.0.0.1` 或 `localhost`，需要使用电脑当前局域网 IP。

当前本机 WLAN 地址为 `10.185.156.172`，小程序接口地址配置为：

```bash
VITE_API_BASE_URL=http://10.185.156.172:8000/api/v1
```

后端需要允许局域网访问，启动命令使用：

```powershell
cd E:\AI-projects\art-api
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

如果真机仍然提示 `ERR_CONNECTION_TIMED_OUT`，说明手机到电脑 `8000` 端口不通，先用管理员 PowerShell 放通端口：

```powershell
cd E:\AI-projects\art-api
.\scripts\allow-miniapp-lan.ps1
```

然后在手机浏览器访问：

```text
http://10.185.156.172:8000/api/v1/health
```

能看到 `{"code":0,"message":"ok","data":{"status":"ok"}}` 后，再重新预览小程序。

如果切换 Wi-Fi 或热点后 IP 变化，执行 `ipconfig` 查看新的 WLAN IPv4 地址，并同步修改 `.env` 中的 `VITE_API_BASE_URL`。
