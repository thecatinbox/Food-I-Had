/**
 * 腾讯位置服务配置
 *
 * 「关联真实餐馆 / 地图选点」需要有效的腾讯位置服务 Key。
 * 报错 please check the key and referer → 多半是这里没填、填错，或 Key 未授权当前小程序。
 *
 * 申请步骤见 README「位置与地图」一节。
 */
module.exports = {
  // 在 https://lbs.qq.com/ 申请的 Key（务必勾选「微信小程序」并填入你的 AppID）
  QQ_MAP_KEY: '',

  // 调用来源名称，填你的小程序名即可（不要空着）
  QQ_MAP_REFERER: '吃过的馆子'
}
