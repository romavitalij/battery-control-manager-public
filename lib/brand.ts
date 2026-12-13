// Шляхи до необов'язкових фірмових матеріалів. Самі файли в репозиторій не входять:
// кожен дилер кладе свої в public/brand/ (див. public/brand/README.md).
// Якщо файлу немає, застосунок працює, а бланк друкується без відповідного елемента.
export const BRAND = {
  logo: "/brand/logo.png",
  pdiTemplate: "/brand/pre-sale_checklist.pdf",
  fontRegular: "/brand/fonts/NouvelR-Regular.ttf",
  fontBold: "/brand/fonts/NouvelR-Bold.ttf",
  icons: {
    checklist: "/brand/icons/checklist.png",
    tire: "/brand/icons/tire.png",
    battery: "/brand/icons/battery.png",
    fan: "/brand/icons/fan.png",
    ateqProof: "/brand/icons/ateq-proof.png",
    protective: "/brand/icons/protective.png",
    executor: "/brand/icons/executor.png",
  },
} as const;
