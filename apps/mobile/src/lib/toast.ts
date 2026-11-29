import { toast } from "sonner-native";

export const showErrorToast = (title: string, id?: string) => {
  toast.error(title, { id });
};
