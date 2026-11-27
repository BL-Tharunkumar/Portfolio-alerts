import Swal from 'sweetalert2';

// Success Modal with automatic timer and smooth animated icon
export const showSuccessAlert = async (title, text, timer = 2200) => {
  return Swal.fire({
    icon: 'success',
    title: `<span style="font-weight: 700; color: #111827; font-size: 1.35rem;">${title}</span>`,
    html: `<span style="color: #4b5563; font-size: 0.95rem; line-height: 1.5;">${text}</span>`,
    confirmButtonColor: '#2563eb',
    confirmButtonText: 'Continue',
    customClass: {
      popup: 'swal2-modern-popup',
      confirmButton: 'swal2-modern-btn',
    },
    timer,
    timerProgressBar: true,
  });
};

// Error Modal for invalid credentials or server errors
export const showErrorAlert = (title, text) => {
  return Swal.fire({
    icon: 'error',
    title: `<span style="font-weight: 700; color: #111827; font-size: 1.35rem;">${title}</span>`,
    html: `<span style="color: #4b5563; font-size: 0.95rem; line-height: 1.5; white-space: pre-line;">${text}</span>`,
    confirmButtonColor: '#2563eb',
    confirmButtonText: 'Try Again',
    customClass: {
      popup: 'swal2-modern-popup',
      confirmButton: 'swal2-modern-btn',
    },
  });
};

// Warning / Validation Modal for missing fields or password rules
export const showWarningAlert = (title, text) => {
  return Swal.fire({
    icon: 'warning',
    title: `<span style="font-weight: 700; color: #111827; font-size: 1.35rem;">${title}</span>`,
    html: `<span style="color: #4b5563; font-size: 0.95rem; line-height: 1.5;">${text}</span>`,
    confirmButtonColor: '#2563eb',
    confirmButtonText: 'Got It',
    customClass: {
      popup: 'swal2-modern-popup',
      confirmButton: 'swal2-modern-btn',
    },
  });
};

// Quick Toast notification for subtle updates
export const showToast = (message, icon = 'success') => {
  const Toast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    didOpen: (toast) => {
      toast.onmouseenter = Swal.stopTimer;
      toast.onmouseleave = Swal.resumeTimer;
    },
  });

  return Toast.fire({
    icon,
    title: message,
  });
};
