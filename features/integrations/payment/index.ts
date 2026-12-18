export const paymentProviderAdapters = {
  stripe: () => import("./stripe"),
  mercadopago: () => import("./mercadopago"),
  manual: () => import("./manual"),
};
