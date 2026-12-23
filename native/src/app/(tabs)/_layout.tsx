import { NativeTabs } from 'expo-router/native-tabs'
import { useApp } from '@/lib/state'
import { C } from '@/lib/theme'

/** The system tab bar: UITabBarController on iPhone (liquid glass where the OS has it), Material navigation bar on Android. */
export default function Tabs() {
  const { t } = useApp()
  return (
    <NativeTabs backgroundColor={C.bg} indicatorColor={C.raised} tintColor="#fff" iconColor={C.muted} labelStyle={{ color: C.muted, selected: { color: '#fff' } }}>
      <NativeTabs.Trigger name="(plan)">
        <NativeTabs.Trigger.Label>{t('plan')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="car.fill" md="directions_car" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(places)">
        <NativeTabs.Trigger.Label>{t('places')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.2.fill" md="group" />
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}
