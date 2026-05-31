<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app'

onLaunch(() => {
  console.info('Art miniapp launched')
})
</script>

<style>
page {
  background: #f7f4ee;
  color: #18212f;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

.page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 32rpx 28rpx 48rpx;
}

button {
  box-sizing: border-box;
}

button::after {
  border: 0;
}
</style>
