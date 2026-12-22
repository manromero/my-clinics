import { DateInput } from "@/lib/components/date-input/date-input";
import { DecimalInput } from "@/lib/components/decimal-input/decimal-input";
import { FormPanel } from "@/lib/components/form-panel/form-panel";
import { SegmentedControl } from "@/lib/components/segmented-control/segmented-control";
import { Select } from "@/lib/components/select/select";
import { Surface } from "@/lib/components/surface/surface";
import { TextInput } from "@/lib/components/text-input/text-input";
import { useActivityForm, type ActivityFormState } from "./use-activity-form";
import type {
  ActivityDraft,
  ActivityEntryContext,
} from "@/lib/activity/activity-entry";
import { formatEuroCents } from "@/lib/format/amounts";
import { formatActivityRate } from "../_lib/activity-format";
import { monthName } from "@/lib/monthly-scope/monthly-scope";
const modeOptions = [
  { value: "percentage", label: "Porcentaje" },
  { value: "direct", label: "Importe directo" },
];

const amountError = "Introduce un importe con un máximo de dos decimales.";

export function ActivityForm({
  pending,
  error,
  onSave,
  onCancel,
  form,
  ...context
}: ActivityEntryContext & {
  form: ActivityFormState;
  pending: boolean;
  error?: string;
  onSave: (entry: ActivityDraft) => void;
  onCancel: () => void;
}) {
  const { scope, row } = context;
  const {
    fields,
    change,
    dateInput,
    submit,
    errors,
    percentage,
    irpf,
    earnings,
    availableClinics,
  } = useActivityForm(form, context, onSave, error);
  const { date, clinicId, description, price, mode, direct } = fields;
  const monthLabel = `${monthName(scope.month)} de ${scope.year}`;
  const dateError =
    errors?.date === "invalid"
      ? "Introduce una fecha válida."
      : errors?.date === "outside-month"
        ? `Selecciona una fecha de ${monthLabel}.`
        : undefined;
  const preview = [
    ...(mode === "percentage"
      ? [
          {
            label: "Porcentaje aplicado",
            value:
              percentage === undefined ? "—" : formatActivityRate(percentage),
          },
        ]
      : []),
    { label: "IRPF aplicado", value: formatActivityRate(irpf) },
    {
      label: "Ganancia bruta",
      value: earnings ? formatEuroCents(earnings.grossCents) : "—",
    },
    {
      label: "Ganancia tras IRPF",
      value: earnings ? formatEuroCents(earnings.netCents) : "—",
    },
  ];

  return (
    <FormPanel
      presentation="modal"
      open
      title={row ? "Editar actividad" : "Nueva actividad"}
      initialFocusRef={dateInput}
      noValidate
      onSubmit={submit}
      onCancel={onCancel}
      pending={pending}
      error={error}
    >
      <div className="space-y-3 sm:space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          <DateInput
            ref={dateInput}
            name="date"
            label="Fecha"
            value={date}
            help={row ? undefined : `Periodo: ${monthLabel}`}
            error={dateError}
            onChange={(event) => change("date", event.target.value)}
            required
          />
          <Select
            name="clinic"
            label="Clínica"
            value={clinicId}
            placeholder="Selecciona una clínica"
            options={availableClinics.map(({ id, name, active }) => ({
              value: id,
              label: active ? name : `${name} (inactiva)`,
            }))}
            onChange={(event) => change("clinicId", event.target.value)}
            error={errors?.clinic ? "Selecciona una clínica." : undefined}
            required
          />
        </div>
        <TextInput
          name="description"
          label="Concepto"
          value={description}
          onChange={(event) => change("description", event.target.value)}
        />
        <SegmentedControl
          label="Modo de cálculo"
          options={modeOptions}
          value={mode}
          onValueChange={(next) =>
            change("mode", next === "direct" ? "direct" : "percentage")
          }
        />
        <div
          className={`grid items-end gap-3 sm:grid-cols-2 sm:gap-4 ${mode === "direct" ? "grid-cols-2" : ""}`}
        >
          <DecimalInput
            name="price"
            label="Importe"
            value={price}
            onValueChange={(value) => change("price", value)}
            adornment="€"
            error={errors?.price ? amountError : undefined}
            required
          />
          {mode === "direct" && (
            <DecimalInput
              name="direct"
              label="Ganancia directa"
              value={direct}
              onValueChange={(value) => change("direct", value)}
              adornment="€"
              error={errors?.direct ? amountError : undefined}
              required
            />
          )}
        </div>
        <Surface
          as="section"
          variant="tonal"
          aria-label="Previsión de ganancias"
          className="p-4!"
        >
          <h3 className="font-label text-label font-semibold">
            Previsión de ganancias
          </h3>
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-sm sm:grid-cols-4">
            {preview.map(({ label, value }) => (
              <div key={label}>
                <dt className="text-caption leading-snug text-on-surface-variant">
                  {label}
                </dt>
                <dd className="font-semibold text-primary tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </Surface>
      </div>
    </FormPanel>
  );
}
