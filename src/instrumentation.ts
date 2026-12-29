export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { trustSystemCertificates } = await import("./lib/certs");
    trustSystemCertificates();
    const { startBot } = await import("./lib/bot");
    void startBot();
  }
}
