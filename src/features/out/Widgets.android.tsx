/**
 * The widgets themselves are only frames. Everything in them is painted by the
 * app (paint.ts), because a widget has neither our letters nor our otters.
 * The names must match app.config.ts.
 */
import { Box, Image, Text } from '@expo/ui/jetpack-compose';
import { background, fillMaxSize, openURL } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, widgetsDirectory } from 'expo-widgets';

import type { Hung, Shown, WidgetName } from './Widgets';

const Frame = (p: Shown) => {
  'widget';
  return p.uri ? (
    <Image source={{ uri: p.uri }} contentScale="crop" contentDescription={p.say} modifiers={[fillMaxSize(), openURL(p.url)]} />
  ) : (
    <Box contentAlignment="center" modifiers={[fillMaxSize(), background('#EADBC6'), openURL('mioamore:///')]}>
      <Text color="#6A4A44">Open the app once</Text>
    </Box>
  );
};

const EMPTY: Shown = { uri: '', say: '', url: '' };
const hang = (name: WidgetName): Hung => {
  const w = createWidget<Shown>(name, Frame, EMPTY);
  return { show: (list) => list.length && w.updateSnapshot(list[0].props) };
};

export const WIDGETS: Record<WidgetName, Hung> | undefined = { Days: hang('Days'), Ticket: hang('Ticket'), Stamp: hang('Stamp'), Print: hang('Print') };
/** Android writes it with one slash, which is allowed, but nobody else reads that. */
export const place: string | undefined = widgetsDirectory?.replace(/^file:\/(?!\/)/, 'file:///');
