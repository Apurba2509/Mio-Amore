/** What lies on a sheet and may be longer than the screen. */
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

export const Roll = ({ children, gap = 16 }: { children: ReactNode; gap?: number }) => (
  <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={s.out} contentContainerStyle={[s.in, { gap }]}>
    {children}
  </ScrollView>
);

const s = StyleSheet.create({
  // Out to the edges of the sheet, so nothing that throws a shadow is cut off.
  out: { flexShrink: 1, marginHorizontal: -22 },
  in: { paddingHorizontal: 22, paddingBottom: 22 },
});
