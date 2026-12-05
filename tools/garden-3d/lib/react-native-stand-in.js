// Stand-in for react-native in the picture pages: the garden's code only reads Platform.select
// (the design tokens).
export const Platform = { OS: 'ios', select: (o) => (o.ios !== undefined ? o.ios : o.default) };
