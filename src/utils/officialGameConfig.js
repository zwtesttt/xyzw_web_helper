const GAME_DATA_BASE_URL = "https://xxz-xyzw-res.hortorgames.com/data";
const GAME_DATA_VERSION_PATTERN = /^[\w-]+$/;

function isValidGameDataVersion(version) {
  return (
    typeof version === "string" && GAME_DATA_VERSION_PATTERN.test(version)
  );
}

async function readOfficialGameDataVersion(fetchConfig) {
  const response = await fetchConfig(`${GAME_DATA_BASE_URL}/version.json`, {
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    throw new Error(`官方数据版本清单返回 HTTP ${response.status}`);
  }

  const data = await response.json();
  if (!isValidGameDataVersion(data?.version)) {
    throw new Error("官方数据版本清单格式不正确");
  }
  return data.version;
}

/**
 * Fetch the official configuration, falling back to the current published
 * version when a game server still advertises an expired data bundle.
 * @param {Function} fetchConfig Fetch implementation.
 * @param {string} preferredVersion Version returned by the game server.
 * @param {string} label Name used in the error message.
 * @returns {Promise<{ version: string, config: object }>} Loaded config.
 */
export async function fetchOfficialGameDataConfig(
  fetchConfig,
  preferredVersion,
  label,
) {
  let version = preferredVersion;
  let response = await fetchConfig(
    `${GAME_DATA_BASE_URL}/${version}/config.json`,
    { signal: AbortSignal.timeout(30000) },
  );

  if (response.status === 404 || response.status === 410) {
    const currentVersion = await readOfficialGameDataVersion(fetchConfig);
    if (currentVersion !== version) {
      version = currentVersion;
      response = await fetchConfig(
        `${GAME_DATA_BASE_URL}/${version}/config.json`,
        { signal: AbortSignal.timeout(30000) },
      );
    }
  }

  if (!response.ok) {
    throw new Error(
      `${label}读取失败（数据版本 ${version}，HTTP ${response.status}）`,
    );
  }

  return { version, config: await response.json() };
}
