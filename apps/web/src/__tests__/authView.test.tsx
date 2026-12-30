import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { LoginView } from '../features/auth/LoginView';
import { apiClient } from '../lib/apiClient';

describe('LoginView', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(apiClient, 'getDemoAccounts').mockResolvedValue([
      {
        email: 'dr.boateng@caresync.demo',
        fullName: 'Dr. Kwame Boateng',
        title: 'Internal Medicine',
        role: 'PHYSICIAN',
        facilityName: 'Central General Hospital',
        demoPassword: 'CareSync2026!',
      },
      {
        email: 'm.osei@caresync.demo',
        fullName: 'Maya Osei',
        title: 'Medical Virtual Assistant',
        role: 'MEDICAL_VA',
        facilityName: 'Central General Hospital',
        demoPassword: 'CareSync2026!',
      },
    ]);
  });

  it('starts with empty email and password fields and collapses sample demo accounts by default', async () => {
    render(<LoginView onAuthenticated={vi.fn()} />);

    const emailInput = screen.getByLabelText('Email') as HTMLInputElement;
    const passwordInput = screen.getByLabelText('Password') as HTMLInputElement;
    expect(emailInput.value).toBe('');
    expect(passwordInput.value).toBe('');

    const toggle = await screen.findByRole('button', { name: /Sample demo accounts/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Dr. Kwame Boateng')).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Dr. Kwame Boateng')).toBeInTheDocument();
  });

  it('switches to Create account mode with name, email, password, role, and facility inputs', async () => {
    const onAuthenticated = vi.fn();
    const registerSpy = vi.spyOn(apiClient, 'register').mockResolvedValue({
      token: 'tok-test',
      user: {
        id: 'usr-123',
        email: 'jordan@hospital.org',
        fullName: 'Jordan Mensah',
        title: 'Registered Nurse, RN',
        role: 'NURSE',
        facilityId: 'fac-westside',
        facilityName: 'Westside Community Clinic',
      },
    });

    render(<LoginView onAuthenticated={onAuthenticated} />);

    fireEvent.click(screen.getByRole('tab', { name: /Create account/i }));

    expect(screen.getByLabelText('Full name')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByLabelText('Role')).toBeInTheDocument();
    expect(screen.getByLabelText('Facility')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Jordan Mensah' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'jordan@hospital.org' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'SecretPass1!' } });
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'NURSE' } });
    fireEvent.change(screen.getByLabelText('Facility'), { target: { value: 'fac-westside' } });

    fireEvent.click(screen.getByRole('button', { name: /^Create account$/i }));

    await waitFor(() => {
      expect(registerSpy).toHaveBeenCalledWith({
        fullName: 'Jordan Mensah',
        email: 'jordan@hospital.org',
        password: 'SecretPass1!',
        role: 'NURSE',
        facilityId: 'fac-westside',
      });
      expect(onAuthenticated).toHaveBeenCalledTimes(1);
    });
  });
});

