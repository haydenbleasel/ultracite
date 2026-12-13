// Stub: stands in for the module the copied code imports, typed where the copied code reads it.
interface InfraMonitoringSeriesMetadata {
  yAxisLimit: number;
  format: string;
  total: number;
  totalAverage: number | string;
}
export interface InfraMonitoringSingleResponse extends InfraMonitoringSeriesMetadata {
  data: { period_start: string; [attribute: string]: string | undefined }[];
}
export interface InfraMonitoringMultiResponse {
  data: { period_start: string; values: Record<string, string | undefined> }[];
  series: Record<string, InfraMonitoringSeriesMetadata>;
  errors?: Record<string, { message: string }>;
}
export type InfraMonitoringResponse =
  | InfraMonitoringSingleResponse
  | InfraMonitoringMultiResponse;
