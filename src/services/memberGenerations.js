export function isGenerationSchemaMissing(error) {
  if (["42703", "42P01", "PGRST204", "PGRST205"].includes(error?.code)) {
    return true;
  }

  const message = error?.message || "";
  return (
    /generation/i.test(message) &&
    /(column|table|relation|schema cache)/i.test(message) &&
    /(does not exist|not found|could not find|schema cache)/i.test(message)
  );
}
