import { ClinicList } from "./clinic-list";
import { listClinics } from "@/lib/clinics/list-clinics";

export async function SavedClinics({ ownerId }: { ownerId: string }) {
  const result = await listClinics();
  return (
    <ClinicList clinics={result.ok ? result.data : null} ownerId={ownerId} />
  );
}
