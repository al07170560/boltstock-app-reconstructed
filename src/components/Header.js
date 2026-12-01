import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { COLORS } from '../constants/colors';
import { useApp } from '../context/AppContext';

export default function Header({ title, empresaNombre }) {
  const { cerrarSesion } = useApp();

  return (
    <View style={styles.header}>
      <View style={styles.brandContainer}>
        <View style={styles.brandRow}>
          <Text style={styles.brandDot}>● </Text>
          <Text style={styles.brandSubtitle}>
            {empresaNombre ? empresaNombre.toUpperCase() : 'BOLTSTOCK INDUSTRIAL'}
          </Text>
        </View>
        <Text style={styles.headerTitle}>{title}</Text>
      </View>
      <View style={styles.headerRightRow}>
        <View style={styles.headerBadgeContainer}>
          <Text style={styles.headerBadgeText}>ONLINE</Text>
        </View>
        <TouchableOpacity
          style={styles.lockBtn}
          onPress={cerrarSesion}
          activeOpacity={0.75}
        >
          <Text style={styles.lockBtnText}>🔒 Bloquear</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.cardBackground,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  brandContainer: {
    flexDirection: 'column',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandDot: {
    color: COLORS.success,
    fontSize: 13,
    marginRight: 4,
  },
  brandSubtitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.primary,
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  headerRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBadgeContainer: {
    backgroundColor: COLORS.badgeBg,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  headerBadgeText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  lockBtn: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  lockBtnText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#475569',
  },
});
