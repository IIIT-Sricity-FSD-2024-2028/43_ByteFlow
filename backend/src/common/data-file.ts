import * as fs from "fs";
import * as path from "path";
import { FileLoggerService } from "./logging/file-logger.service";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "byteflow-data.json");

// ponytail: serialize writes — async prevents event-loop block, queue prevents corruption
let writeQueue: Promise<void> = Promise.resolve();

export async function ensureDataDir(): Promise<void> {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export async function loadData(): Promise<any | null> {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (error) {
    console.error("Error loading data file:", error);
    FileLoggerService.writeToErrorLog({
      name: "PersistenceError",
      message: `loadData failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
      stack: error instanceof Error ? error.stack : undefined,
    });
  }
  return null;
}

export async function saveData(data: any): Promise<void> {
  try {
    await ensureDataDir();
    writeQueue = writeQueue.then(() =>
      fs.promises.writeFile(DATA_FILE, JSON.stringify(data), "utf-8"),
    );
    await writeQueue;
  } catch (error) {
    console.error("Error saving data file:", error);
    FileLoggerService.writeToErrorLog({
      name: "PersistenceError",
      message: `saveData failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
      stack: error instanceof Error ? error.stack : undefined,
    });
  }
}
