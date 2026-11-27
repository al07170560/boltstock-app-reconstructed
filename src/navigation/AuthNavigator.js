import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import LoginScreen from '../screens/LoginScreen';
import SupervisorScreen from '../screens/SupervisorScreen';
import CambiarPINScreen from '../screens/CambiarPINScreen';

const Stack = createStackNavigator();

export default function AuthNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Login"
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Supervisor" component={SupervisorScreen} />
      <Stack.Screen name="CambiarPIN" component={CambiarPINScreen} />
    </Stack.Navigator>
  );
}
