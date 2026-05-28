export interface Logger {
  info(tag: string, message: string): void;
  warn(tag: string, message: string): void;
  error(tag: string, message: string): void;
}

interface Sinks {
  info: (line: string) => void;
  warn: (line: string) => void;
  error: (line: string) => void;
}

const consoleSinks: Sinks = {
  info: (line) => console.log(line),
  warn: (line) => console.warn(line),
  error: (line) => console.error(line),
};

/** Creates a leveled logger that prefixes each line with `[tag]`. */
export function createLogger(sinks: Sinks = consoleSinks): Logger {
  return {
    info: (tag, message) => sinks.info(`[${tag}] ${message}`),
    warn: (tag, message) => sinks.warn(`[${tag}] ${message}`),
    error: (tag, message) => sinks.error(`[${tag}] ${message}`),
  };
}
