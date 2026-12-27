import { Redirect, Slot } from 'expo-router';

import { LAB } from '@/config/lab';

export default function LabLayout() {
  return LAB ? <Slot /> : <Redirect href="/" />;
}
