import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';

const TAB_LABELS = {
  Inicio: 'Inicio',
  Inventario: 'Inventario',
  Pedidos: 'Pedidos',
  AnaliticaProduccion: 'Costos',
};

const TAB_ICONS = {
  Inicio: '⌂',
  Inventario: '▦',
  Pedidos: '☷',
  AnaliticaProduccion: '$',
};

export default function BottomNavigationBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((route) => route.name !== 'Empresa');

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {routes.map((route) => {
        const index = state.routes.findIndex((item) => item.key === route.key);
        const focused = state.index === index;
        const label = descriptors[route.key]?.options?.tabBarLabel || TAB_LABELS[route.name];

        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={focused ? { selected: true } : {}}
            accessibilityLabel={String(label)}
            onPress={() => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
            }}
            style={styles.tab}
            activeOpacity={0.75}
          >
            <Text style={[styles.icon, focused && styles.activeText]}>{TAB_ICONS[route.name]}</Text>
            <Text style={[styles.label, focused && styles.activeText]} numberOfLines={1}>
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: COLORS.cardBackground,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  icon: {
    color: COLORS.textSecondary,
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 22,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  activeText: {
    color: COLORS.primary,
  },
});
