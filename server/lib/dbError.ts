export function describeDatabaseError(error: unknown, fallbackMessage: string): { status: number; message: string } {
  if (!error || typeof error !== 'object') {
    return { status: 500, message: fallbackMessage };
  }
  const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined;
  const meta = 'meta' in error && error.meta && typeof error.meta === 'object'
    ? (error.meta as Record<string, unknown>)
    : undefined;
  const target = typeof meta?.table === 'string'
    ? meta.table
    : typeof meta?.column === 'string'
      ? meta.column
      : typeof meta?.modelName === 'string'
        ? meta.modelName
        : undefined;
  const detail = target ? ` (${target})` : '';

  if (code === 'P2021' || code === 'P2022') {
    return {
      status: 503,
      message: `Migrasi database belum lengkap${detail} [${code}]. Jalankan "npx prisma migrate deploy" pada database produksi.`,
    };
  }
  if (code === 'P1001' || code === 'P1002' || code === 'P1008' || code === 'P1017' || code === 'P2024') {
    return {
      status: 503,
      message: `Koneksi database sedang sibuk atau baru aktif kembali [${code}]. Coba muat ulang dalam beberapa detik.`,
    };
  }
  const name = error instanceof Error ? error.name : undefined;
  const tag = code ?? (name && name !== 'Error' ? name : undefined);
  return {
    status: 500,
    message: tag ? `${fallbackMessage} [${tag}]` : fallbackMessage,
  };
}
