import { runJobSync } from "./sync-all-jobs";

runJobSync("IN").catch(console.error);
