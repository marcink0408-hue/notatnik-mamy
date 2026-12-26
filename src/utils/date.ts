const pad = (n: number) => String(n).padStart(2, "0");
export const toLocalYMD = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayYMD = (): string => toLocalYMD(new Date());
