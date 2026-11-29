/**
 * The memorial khatmas' data (D59): the demonstration khatmas shown where no server can be had,
 * as the Proches tab does (D33). The khatmas made on this phone are kept by the feature's store
 * in the device storage; the server's tables are written (supabase/migrations) but not applied.
 */
export {
  createDemoMemorialKhatmas,
  DEMO_COMPLETED_MEMORIAL_ID,
  DEMO_MEMORIAL_ID,
  type DemoMemorialOptions,
} from './demo-memorials';
