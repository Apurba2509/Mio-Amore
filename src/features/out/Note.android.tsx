/**
 * A notification on Android, laid out by us: their otter, making the face that
 * belongs to it, next to what they said. Pulled open, there is more room and,
 * where it makes sense, something to give back at once.
 */
import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, height, openURL, padding, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createCustomNotification } from 'expo-widgets';

import type { Card } from './cards';

interface Props {
  face: string;
  title: string;
  body: string;
  short: string;
  back: string;
  backUrl: string;
}

const Note = createCustomNotification<Props>('Note', (p, environment) => {
  'widget';
  const ink = environment.colorScheme === 'dark' ? '#F7E8D4' : '#2F1B1B';
  const soft = environment.colorScheme === 'dark' ? '#D2B9A2' : '#6A4A44';
  const words = (body: string, lines: number) => (
    <Column modifiers={[padding(12, 0, 0, 0)]}>
      <Text color={ink} style={{ fontSize: 15, fontWeight: 'bold' }} maxLines={1}>
        {p.title}
      </Text>
      {body ? (
        <Text color={soft} style={{ fontSize: 14 }} maxLines={lines}>
          {body}
        </Text>
      ) : null}
    </Column>
  );
  const row = (face: number, body: string, lines: number) => (
    <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
      {p.face ? <Image source={{ uri: p.face }} contentScale="fit" modifiers={[size(face, face)]} /> : <Spacer modifiers={[width(1)]} />}
      {words(body, lines)}
    </Row>
  );
  return {
    collapsed: row(46, p.short, 1),
    headsUp: row(56, p.short, 2),
    expanded: (
      <Column modifiers={[fillMaxWidth(), padding(0, 4, 0, 4)]}>
        {row(84, p.body, 5)}
        {p.back ? (
          <Row modifiers={[padding(96, 6, 0, 0)]}>
            <Box modifiers={[openURL(p.backUrl), height(40)]} contentAlignment="center">
              <Text color={environment.colorScheme === 'dark' ? '#F08A98' : '#B0223C'} style={{ fontSize: 15, fontWeight: 'bold' }}>
                {p.back}
              </Text>
            </Box>
          </Row>
        ) : null}
      </Column>
    ),
  };
});

export const postNote: ((card: Card, o: { faceUri?: string; channel: string }) => Promise<void>) | undefined = async (card, { faceUri, channel }) => {
  await Note.post(
    { face: faceUri ?? '', title: card.title, body: card.body ?? '', short: card.short ?? card.body ?? '', back: card.back?.title ?? '', backUrl: card.back ? `mioamore://${card.back.url}` : '' },
    { id: card.id, channelId: channel, title: card.title, text: card.short ?? card.body, url: `mioamore://${card.url}`, alertOnlyOnce: false, autoCancel: true },
  );
};
