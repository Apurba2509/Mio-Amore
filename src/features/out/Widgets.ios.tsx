/** Four frames for iPhones. The note and the game are not hung up there yet. */
import { Image, Text, VStack } from '@expo/ui/swift-ui';
import { accessibilityLabel, aspectRatio, containerBackground, foregroundStyle, resizable, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, widgetsDirectory } from 'expo-widgets';

import type { Hung, Shown, Wall, WidgetName } from './names';

const Frame = (p: Shown) => {
  'widget';
  return (
    <VStack modifiers={[containerBackground('#EADBC6', 'widget'), widgetURL(p.url || 'mioamore:///')]}>
      {p.uri ? <Image uiImage={p.uri} modifiers={[resizable(), aspectRatio({ contentMode: 'fill' }), accessibilityLabel(p.say)]} /> : <Text modifiers={[foregroundStyle('#6A4A44')]}>Open the app once</Text>}
    </VStack>
  );
};

const EMPTY: Shown = { uri: '', say: '', url: '' };
const hang = (name: WidgetName): Hung => {
  const w = createWidget<Shown>(name, Frame, EMPTY);
  return { show: (list) => w.updateTimeline(list.map((e) => ({ date: new Date(e.at), props: e.props }))) };
};

export const WIDGETS: Partial<Record<WidgetName, Hung>> | undefined = { Days: hang('Days'), Ticket: hang('Ticket'), Stamp: hang('Stamp'), Print: hang('Print') };
/** Android writes it with one slash, which is allowed, but nobody else reads that. */
export const place: string | undefined = widgetsDirectory?.replace(/^file:\/(?!\/)/, 'file:///');
export const wall: Wall | undefined = undefined;
