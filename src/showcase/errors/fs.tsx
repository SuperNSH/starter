import { View, signal } from "nsh";
import type { JSX } from "nsh";
import { readFile } from "fs/promises";
import { t } from "nsh/i18n";
import { dataDir } from "../../services/logging";
import { AppError } from "../../services/error";
import { Button } from "../../ui/Button";
import { Muted } from "../../ui/Text";
import type { Log } from "./record";
import { Link } from "./structured";

export function missingPath(): string | null {
  const base = dataDir();
  return base ? `${base}/nsh-starter-error-playground/missing-settings.json` : null;
}

export async function loadSettings(path: string): Promise<string> {
  try {
    return await readFile(path, "utf8");
  } catch (cause) {
    const reason = cause instanceof Error ? cause : new Error(String(cause));
    const missing = /ENOENT|no such file/i.test(`${(cause as { code?: string }).code ?? ""} ${reason.message}`);
    const kind = missing ? "entity not found" : "io error";
    throw new AppError("settings.load", "Could not load the saved settings", `while reading ${path}`, new AppError("io", kind, reason.message));
  }
}

export function chainOf(error: AppError): AppError[] {
  const chain: AppError[] = [];
  let at: AppError | undefined = error;
  while (at !== undefined) {
    chain.push(at);
    at = at.cause;
  }
  return chain;
}

export function FsError(props: { log: Log }): JSX.Element {
  const failure = signal<AppError | null>(null);
  const read = async () => {
    try {
      const path = missingPath();
      if (path === null) throw new AppError("settings.load", "Could not load the saved settings", "this platform has no data folder");
      await loadSettings(path);
      failure.set(null);
    } catch (error) {
      const app = error as AppError;
      props.log.record(app.code, app.message, "Inline");
      failure.set(app);
    }
  };
  return (
    <View class="gap-3">
      <View class="flex-row flex-wrap items-center gap-3">
        <Button variant="outline" onPress={() => void read()}>
          {t("errors.fs.read")}
        </Button>
        {failure() === null ? <Muted>{t("errors.fs.empty")}</Muted> : null}
      </View>
      {failure() === null ? null : (
        <View testID="errors-fs-chain" class="gap-2">
          {chainOf(failure()!).map((link, depth) => (
            <Link depth={depth} error={link} />
          ))}
        </View>
      )}
    </View>
  );
}
