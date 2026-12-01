


import React, { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import PasswordInput from './PasswordInput';
import { showSuccessAlert, showWarningAlert } from '../utils/alert';

const SlidersIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="4" y1="21" x2="4" y2="14" />
    <line x1="4" y1="10" x2="4" y2="3" />
    <line x1="12" y1="21" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12" y2="3" />
    <line x1="20" y1="21" x2="20" y2="16" />
    <line x1="20" y1="12" x2="20" y2="3" />
    <line x1="1" y1="14" x2="7" y2="14" />
    <line x1="9" y1="8" x2="15" y2="8" />
    <line x1="17" y1="16" x2="23" y2="16" />
  </svg>
);

const KeyIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
  </svg>
);

const PencilIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
  </svg>
);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$%^&*_\-]).{8,}$/;


// Key under which your login flow stores the JWT. Change if yours is different.
const TOKEN_KEY = 'token';

/**
 * Calls PUT /api/user/profile with the JWT in the Authorization header.
 * Returns the updated UserResponse, or throws an Error with a readable message.
 */
const updateProfileApi = async (payload) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    throw new Error('You are not logged in. Please log in again.');
  }

  let response;
  try {
    response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/user/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Cannot reach the server. Please try again.');
  }

  if (!response.ok) {
    let message = 'Something went wrong. Please try again.';
    try {
      const data = await response.json();
      message = data.message || data.error || message;
    } catch {
      // response had no JSON body; keep default message
    }
    throw new Error(message);
  }

  return response.json();
};

const ProfileSettings = ({ userName, userEmail, onLogout, onProfileUpdate }) => {
  const [activeTab, setActiveTab] = useState('details');
  const [isSaving, setIsSaving] = useState(false);

  // Profile details state
  const [email, setEmail] = useState(userEmail || '');
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [displayName, setDisplayName] = useState(userName || '');


  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    setEmail(userEmail || '');
  }, [userEmail]);

  useEffect(() => {
    setDisplayName(userName || '');
  }, [userName]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    const trimmedName = displayName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      showWarningAlert('Missing Name', 'Display name cannot be empty.');
      return;
    }

    if (isEditingEmail && !EMAIL_REGEX.test(trimmedEmail)) {
      showWarningAlert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateProfileApi({
        name: trimmedName,
        email: trimmedEmail,
      });

      const savedName = updated?.name || trimmedName;
      const savedEmail = updated?.email || trimmedEmail;

      localStorage.setItem('userName', savedName);
      if (savedEmail) {
        localStorage.setItem('userEmail', savedEmail);
      }


      if (onProfileUpdate) {
        onProfileUpdate({ name: savedName, email: savedEmail });
      }

      setIsEditingEmail(false);
      await showSuccessAlert('Profile Updated', 'Your profile settings have been saved.');
    } catch (err) {
      showWarningAlert('Update Failed', err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEmailEdit = () => {
    setEmail(userEmail || '');
    setIsEditingEmail(false);
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    if (!currentPassword || !newPassword || !confirmPassword) {
      showWarningAlert('Incomplete Form', 'Please fill in all password fields.');
      return;
    }

    if (newPassword !== confirmPassword) {
      showWarningAlert('Password Mismatch', 'New passwords do not match. Please re-enter them.');
      return;
    }

    if (!PASSWORD_REGEX.test(newPassword)) {
      showWarningAlert(
        'Password Requirements',
        'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character (@, #, $, %, ^, *, -, _).'
      );
      return;
    }

    if (newPassword === currentPassword) {
      showWarningAlert('Same Password', 'New password must be different from your current password.');
      return;
    }

    setIsSaving(true);
    try {
      // name and email are sent too, in case UpdateUserRequest validates them as required.
      await updateProfileApi({
        name: (userName || displayName).trim(),
        email: (userEmail || email).trim(),
        currentPassword,
        password: newPassword,
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await showSuccessAlert('Password Updated', 'Your password has been changed successfully.');
    } catch (err) {
      showWarningAlert('Update Failed', err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />

      <div className="dashboard-main">
        {/* Top Bar */}
        <div className="dashboard-topbar">
          <div className="dashboard-breadcrumb">
            Dashboard / <span>Profile</span>
          </div>
        </div>

        <div className="dashboard-content">
          <div className="profile-settings-card">
            <h1 className="profile-settings-title">Profile settings</h1>

            {/* Tab Switcher */}
            <div className="profile-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'details'}
                className={`profile-tab-btn${activeTab === 'details' ? ' active' : ''}`}
                onClick={() => setActiveTab('details')}
              >
                <SlidersIcon />
                <span>Profile Details</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'password'}
                className={`profile-tab-btn${activeTab === 'password' ? ' active' : ''}`}
                onClick={() => setActiveTab('password')}
              >
                <KeyIcon />
                <span>Change Password</span>
              </button>
            </div>

            <hr className="profile-divider" />

            {activeTab === 'details' ? (
              <form onSubmit={handleSaveProfile} className="profile-form">
                {/* Registered Email */}
                <div className="profile-field-group">
                  <label className="profile-field-label">Registered email</label>
                  {isEditingEmail ? (
                    <div className="profile-email-edit-row">
                      <input
                        type="email"
                        className="profile-input"
                        placeholder="name@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="profile-email-cancel-btn"
                        onClick={handleCancelEmailEdit}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="profile-email-display">
                      <span className="profile-email-text">{email || 'No email set'}</span>
                      <button
                        type="button"
                        className="profile-change-link"
                        onClick={() => setIsEditingEmail(true)}
                      >
                        <PencilIcon />
                        <span>change</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Display Name */}
                <div className="profile-field-group">
                  <label className="profile-field-label" htmlFor="profile-display-name">
                    Display name
                  </label>
                  <input
                    id="profile-display-name"
                    type="text"
                    className="profile-input"
                    placeholder="Enter your name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </div>



                <button type="submit" className="btn-profile-save" disabled={isSaving}>
                  {isSaving ? 'SAVING...' : 'SAVE CHANGES'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleUpdatePassword} className="profile-form profile-password-form">
                <div className="profile-field-group">
                  <label className="profile-field-label">Current password</label>
                  <PasswordInput
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="profile-field-group">
                  <label className="profile-field-label">New password</label>
                  <PasswordInput
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="profile-field-group">
                  <label className="profile-field-label">Confirm new password</label>
                  <PasswordInput
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>

                <button type="submit" className="btn-profile-save" disabled={isSaving}>
                  {isSaving ? 'UPDATING...' : 'UPDATE PASSWORD'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileSettings;

