import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Seg } from "@/client/components/optic";
import { setCurrency } from "@/serverFunctions/currency";
import { Currency, CURRENCY_NAMES } from "@/shared/currency";
import { currencyQueryOptions } from "./currencyQueries";
import { Row } from "./optic/layout";

const CURRENCY_OPTIONS = [
  { value: Currency.Usd, label: "USD" },
  { value: Currency.Eur, label: "EUR" },
  { value: Currency.Gbp, label: "GBP" },
];

export function CurrencySetting() {
  const queryClient = useQueryClient();
  const query = useQuery(currencyQueryOptions());
  const save = useMutation({
    mutationFn: (currency: Currency) => setCurrency({ data: { currency } }),
    onSuccess: async (_, currency) => {
      // Switching currency needs the matching exchange rate.
      await queryClient.invalidateQueries({
        queryKey: currencyQueryOptions().queryKey,
      });
      toast.success(`Ahora el CPC se muestra en ${CURRENCY_NAMES[currency]}`);
    },
    onError: () => toast.error("No hemos podido guardar tu moneda."),
  });

  return (
    <Row label="Moneda">
      {query.data ? (
        <Seg
          label="Moneda"
          options={CURRENCY_OPTIONS.map((option) => ({
            ...option,
            disabled: save.isPending,
          }))}
          value={save.isPending ? save.variables : query.data.currency}
          onChange={(currency) => {
            if (currency !== query.data.currency) save.mutate(currency);
          }}
        />
      ) : (
        // Keeps the row's height while the saved currency loads.
        <span className="o-ghost" style={{ width: 160, height: 32 }} />
      )}
    </Row>
  );
}
