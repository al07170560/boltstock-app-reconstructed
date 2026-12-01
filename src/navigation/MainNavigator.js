import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useApp } from '../context/AppContext';
import { puedeVerCostos } from '../domain/businessRules';
import HomeScreen from '../screens/HomeScreen';
import InventoryScreen from '../screens/InventoryScreen';
import OrdersScreen from '../screens/OrdersScreen';
import CompanyScreen from '../screens/CompanyScreen';
import BottomNavigationBar from '../components/BottomNavigationBar';
import CambiarPINScreen from '../screens/CambiarPINScreen';
import SupervisorScreen from '../screens/SupervisorScreen';
import RecoveredScreensScreen from '../screens/RecoveredScreensScreen';
import TeamManagementScreen from '../screens/TeamManagementScreen';
import MaintenanceScreen from '../screens/MaintenanceScreen';
import ProductionAnalyticsScreen from '../screens/ProductionAnalyticsScreen';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

// Tabs principales de la app
function AppTabs() {
  const { usuarioActual } = useApp();

  return (
    <Tab.Navigator
      initialRouteName="Inicio"
      screenOptions={{
        headerShown: false,
      }}
      tabBar={(props) => <BottomNavigationBar {...props} />}
    >
      <Tab.Screen name="Inicio" component={HomeScreen} />
      <Tab.Screen name="Inventario" component={InventoryScreen} />
      <Tab.Screen name="Pedidos" component={OrdersScreen} />
      <Tab.Screen name="Empresa" component={CompanyScreen} />
      {puedeVerCostos(usuarioActual?.rol) && (
        <Tab.Screen
          name="AnaliticaProduccion"
          component={ProductionAnalyticsScreen}
          options={{ tabBarLabel: 'Costos' }}
        />
      )}
    </Tab.Navigator>
  );
}

// Navegador principal: tabs + pantallas modales de supervisor/PIN
export default function MainNavigator() {
  return (
    <Stack.Navigator initialRouteName="RecoveredScreens" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="RecoveredScreens" component={RecoveredScreensScreen} />
      <Stack.Screen name="AppTabs" component={AppTabs} />
      <Stack.Screen name="Supervisor" component={SupervisorScreen} />
      <Stack.Screen name="CambiarPIN" component={CambiarPINScreen} />
      <Stack.Screen name="Equipo" component={TeamManagementScreen} />
      <Stack.Screen name="Mantenimiento" component={MaintenanceScreen} />
      <Stack.Screen name="AnaliticaProduccion" component={ProductionAnalyticsScreen} />
    </Stack.Navigator>
  );
}
