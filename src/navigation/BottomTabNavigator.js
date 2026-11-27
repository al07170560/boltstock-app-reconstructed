import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

// Pantallas
import HomeScreen from '../screens/HomeScreen';
import InventoryScreen from '../screens/InventoryScreen';
import OrdersScreen from '../screens/OrdersScreen';
import CompanyScreen from '../screens/CompanyScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';

const Tab = createBottomTabNavigator();

export default function BottomTabNavigator() {
  return (
    <Tab.Navigator
      initialRouteName="Inicio"
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },
      }}
    >
      <Tab.Screen name="Inicio" component={HomeScreen} />
      <Tab.Screen name="Inventario" component={InventoryScreen} />
      <Tab.Screen name="Pedidos" component={OrdersScreen} />
      <Tab.Screen name="Empresa" component={CompanyScreen} />
      <Tab.Screen name="CambiarPassword" component={ChangePasswordScreen} />
    </Tab.Navigator>
  );
}
