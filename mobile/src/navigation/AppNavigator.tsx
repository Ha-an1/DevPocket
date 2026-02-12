import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import LoginScreen from '../screens/Login';
import DashboardScreen from '../screens/Dashboard';
import EditorScreen from '../screens/Editor';
import AddDeviceScreen from '../screens/AddDevice';
import FileExplorerScreen from '../screens/FileExplorer';
import TerminalScreen from '../screens/Terminal';

export type RootStackParamList = {
  Login: undefined;
  Dashboard: { username: string; backendUrl: string };
  Editor: { deviceId: string; backendUrl: string; username: string; filePath?: string };
  AddDevice: undefined;
  FileExplorer: { deviceId: string; path?: string };
  Terminal: { deviceId: string; backendUrl: string; username: string };
};

const Stack = createStackNavigator<RootStackParamList>();

export default function AppNavigator() {
  return (
    <Stack.Navigator initialRouteName="Login">
      <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Dashboard" component={DashboardScreen} />
      <Stack.Screen name="Editor" component={EditorScreen} />
      <Stack.Screen name="AddDevice" component={AddDeviceScreen} options={{ title: 'Pair Device' }} />
      <Stack.Screen name="FileExplorer" component={FileExplorerScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Terminal" component={TerminalScreen} options={{ title: 'Terminal' }} />
    </Stack.Navigator>
  );
}
