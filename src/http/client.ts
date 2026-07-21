import axios, { type AxiosInstance } from "axios";
import { createCookieJar, attachCookieJar } from "./cookieJar.js";
import {
  DEFAULT_ACCEPT_LANGUAGE,
  DEFAULT_USER_AGENT,
  INITIAL_URL,
  SITE_ORIGIN,
} from "../config.js";

export function createHttpClient(): AxiosInstance {
  const jar = createCookieJar();

  const client = axios.create({
    // A document URL here makes Axios append request paths after inicio.xhtml.
    baseURL: SITE_ORIGIN,
    timeout: 30000,
    maxRedirects: 5,
    beforeRedirect: (options) => {
      // The site sometimes emits an http:// redirect although port 80 is closed.
      // Browsers upgrade it through HSTS; mirror that behaviour in Axios.
      if (options.hostname === "jurisprudencia.pj.gob.pe" && options.protocol === "http:") {
        options.protocol = "https:";
        options.port = 443;
      }
    },
    headers: {
      "User-Agent": DEFAULT_USER_AGENT,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": DEFAULT_ACCEPT_LANGUAGE,
    },
    jar,
    withCredentials: true,
  });

  return attachCookieJar(client, jar);
}
