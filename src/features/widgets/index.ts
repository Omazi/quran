/**
 * The widgets (D80): what the app writes for « Mon jardin » and « Verset du jour ». The widgets
 * themselves are Swift (targets/widgets); everything else in this folder is private.
 */
export { useWidgetSync, type WidgetSyncDependencies } from './use-widget-sync';
export { buildWidgetSnapshot, type WidgetSnapshot } from './widget-snapshot';
