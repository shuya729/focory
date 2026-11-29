import { toast } from "sonner-native";

// 同じ id のトーストは1つにまとめて表示される
export const showErrorToast = (title: string, id?: string) => {
  toast.error(title, { id });
};
