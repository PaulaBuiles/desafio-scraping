import { CookieJar } from "tough-cookie";
import { wrapper } from "axios-cookiejar-support";
import type { AxiosInstance } from "axios";

export function createCookieJar(): CookieJar {
  return new CookieJar();
}

export function attachCookieJar(client: AxiosInstance, jar: CookieJar): AxiosInstance {
  client.defaults.jar = jar;
  return wrapper(client);
}
