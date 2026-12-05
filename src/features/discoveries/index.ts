/**
 * What the app says once, where it serves (« le reste se découvre dans l'appli », D114): the
 * question of whether a discovery was already shown. The log itself is in `src/store`.
 */
export {
  DiscoveryLogProvider,
  useDiscovery,
  type DiscoveryState,
  type DiscoveryStatus,
} from './discovery-context';
