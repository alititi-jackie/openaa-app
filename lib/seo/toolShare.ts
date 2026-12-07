// Only fixed public entry points belong here. Never include a user's current book or query.
export const toolShare = {
  ledger: {
    title: "生活收支账本",
    path: "/profile/ledger",
    description: "轻松记录日常开支、收入和汇款，随时查看收支情况。支持登录版和免登录版。",
  },
  directory: {
    title: "我的地址电话本",
    path: "/profile/directory",
    description: "保存常用地址和电话号码，快速搜索、一键拨号或打开地图导航。",
  },
  navigation: {
    title: "我的导航",
    path: "/navigation/my",
    description: "收藏和整理常用网站，换手机或电脑也能随时打开自己的导航。",
  },
  guide: {
    title: "生活收支账本使用说明",
    path: "/profile/ledger/guide",
    description: "了解如何记账、查询收支、导出和备份账目。",
  },
} as const;

export function toolForPath(pathname: string) {
  return Object.values(toolShare).find(item => item.path === pathname.replace(/\/$/, ""));
}

export function toolButton(key: keyof typeof toolShare) {
  const { title, path, description } = toolShare[key];
  return { title, path, text: description, ariaLabel: "分享" + title };
}
