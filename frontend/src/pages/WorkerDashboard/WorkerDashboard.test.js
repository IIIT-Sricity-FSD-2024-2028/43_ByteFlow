// Test script to verify the WorkerDashboard implementation
import { render, screen } from '@testing-library/react';
import WorkerDashboard from './WorkerDashboard';

// Mock the components that the dashboard uses
jest.mock('../../components/TaskCard/TaskCard', () => () => <div>TaskCard</div>);
jest.mock('../../components/WeeklyAttendance/WeeklyAttendance', () => () => <div>WeeklyAttendance</div>);
jest.mock('../../components/Notifications/Notifications', () => () => <div>Notifications</div>);
jest.mock('../../components/WeatherWidget/WeatherWidget', () => () => <div>WeatherWidget</div>);

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(key => {
    if (key === 'userName') return 'John Doe';
    if (key === 'userRole') return 'Worker';
    return null;
  })
};
Object.defineProperty(window, 'localStorage', { value: localStorageMock });

ddescribe('WorkerDashboard', () => {
  test('renders dashboard with all required components', () => {
    render(<WorkerDashboard />);
    
    // Check header elements
    expect(screen.getByText(/Welcome back, John/)).toBeInTheDocument();
    expect(screen.getByText(/Worker/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Check In/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Check Out/ })).toBeInTheDocument();
    
    // Check statistics row
    expect(screen.getByText(/Tasks Completed/)).toBeInTheDocument();
    expect(screen.getByText(/85%/)).toBeInTheDocument();
    expect(screen.getByText(/32\/40/)).toBeInTheDocument();
    
    // Check main content sections
    expect(screen.getByText(/Today\'s Tasks/)).toBeInTheDocument();
    expect(screen.getByText(/1 Active | 2 Total/)).toBeInTheDocument();
    expect(screen.getByText(/Weekly Attendance/)).toBeInTheDocument();
    
    // Check sidebar sections
    expect(screen.getByText(/Quick Actions/)).toBeInTheDocument();
    expect(screen.getByText(/Notifications/)).toBeInTheDocument();
    expect(screen.getByText(/Weather/)).toBeInTheDocument();
    
    // Check quick action buttons
    expect(screen.getByRole('button', { name: /View My Schedule/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Attendance/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Report Issue/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /My Wages/ })).toBeInTheDocument();
    
    // Check empty state message
    expect(screen.getByText(/No tasks assigned yet/)).toBeInTheDocument();
  });
});
