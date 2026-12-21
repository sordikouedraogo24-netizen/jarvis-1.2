/* ── The user's Google Cast device ──────────────────────────────────────────────
 * Settings ▸ Remote PC & TV ▸ "Find Cast devices": scan the home Wi-Fi (CastDiscovery.kt),
 * pick one, and it's remembered here. `castTv` is what the brain's `tv_control` drives
 * (remote/cast.ts), null when none is chosen. When the device moves to a new address,
 * tv_control finds it again by its id and the new address is saved. */

import { useCallback, useMemo, useState } from "react";
import { readJson, writeJson } from "../../brain/memory/store";
import { castDiscover } from "../../brain/platform/cast";
import { CAST_KEY, kv, sanitizeCastConfig } from "./storage";

export function useCastLink() {
  const [castConfig, setCastConfig] = useState(() =>
    sanitizeCastConfig(readJson(kv, CAST_KEY, null)),
  );
  const [castFound, setCastFound] = useState([]);
  const [castScanning, setCastScanning] = useState(false);

  const castTv = useMemo(() => {
    if (!castConfig) return null;
    return {
      ...castConfig,
      moved: (device) => {
        const cur = sanitizeCastConfig(readJson(kv, CAST_KEY, null));
        if (!cur || cur.id !== device.id) return;
        const next = sanitizeCastConfig({ ...cur, host: device.host, port: device.port });
        if (!next) return;
        writeJson(kv, CAST_KEY, next);
        setCastConfig(next);
      },
    };
  }, [castConfig]);

  // A scan says what it found; nothing is chosen until the user picks one.
  const findCast = useCallback(async () => {
    setCastScanning(true);
    try {
      const r = await castDiscover(5_000);
      const devices = r.devices.map(sanitizeCastConfig).filter(Boolean);
      setCastFound(devices);
      if (devices.length) {
        return {
          ok: true,
          summary: `${devices.length} appareil${devices.length === 1 ? "" : "s"} Cast trouvé${devices.length === 1 ? "" : "s"}.`,
        };
      }
      return {
        ok: false,
        summary:
          r.summary ||
          "Aucun appareil Cast n’a répondu. Vérifie que la TV est allumée et sur le même Wi-Fi que ce téléphone.",
      };
    } finally {
      setCastScanning(false);
    }
  }, []);

  const pickCast = useCallback((device) => {
    const next = sanitizeCastConfig(device);
    if (!next) return { ok: false, summary: "Cet appareil Cast ne peut pas être utilisé." };
    writeJson(kv, CAST_KEY, next);
    setCastConfig(next);
    return { ok: true, summary: `JARVIS diffusera sur ${next.name}.` };
  }, []);

  const forgetCast = useCallback(() => {
    kv.remove(CAST_KEY);
    setCastConfig(null);
  }, []);

  return { castConfig, castTv, castFound, castScanning, findCast, pickCast, forgetCast };
}
