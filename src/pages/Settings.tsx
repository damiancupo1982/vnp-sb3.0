import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  Globe,
  Save,
  Users as UsersIcon,
  UserPlus,
  Shield,
  Lock,
  RefreshCw,
  Trash2,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { useStore } from '../store/useStore';
import AutoBackupControls from '../components/AutoBackupControls';
import { UserAccount, UserRole } from '../types';

interface BusinessFormState {
  businessName: string;
  tagline: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
  email: string;
  website: string;
}

interface UserFormState {
  id?: string;
  name: string;
  username: string;
  password: string;
  role: UserRole;
  isActive: boolean;
}

const emptyBusinessForm: BusinessFormState = {
  businessName: '',
  tagline: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  zipCode: '',
  phone: '',
  email: '',
  website: ''
};

const defaultUserForm: UserFormState = {
  name: '',
  username: '',
  password: '',
  role: 'seller',
  isActive: true
};

const Settings: React.FC = () => {
  const {
    businessConfig,
    updateBusinessProfile,
    users,
    createUserAccount,
    updateUserAccount: updateUserAccountAction,
    removeUserAccount
  } = useStore();

  const [businessForm, setBusinessForm] = useState<BusinessFormState>(emptyBusinessForm);
  const [savingBusiness, setSavingBusiness] = useState(false);
  const [businessFeedback, setBusinessFeedback] = useState<string>('');

  const [userForm, setUserForm] = useState<UserFormState>(defaultUserForm);
  const [userFeedback, setUserFeedback] = useState<string>('');
  const [userError, setUserError] = useState<string>('');
  const [userBusy, setUserBusy] = useState(false);

  const activeAdmins = useMemo(
    () => users.filter(user => user.role === 'admin' && user.isActive),
    [users]
  );

  useEffect(() => {
    if (businessConfig) {
      setBusinessForm({
        businessName: businessConfig.businessName || '',
        tagline: businessConfig.tagline || '',
        addressLine1: businessConfig.addressLine1 || '',
        addressLine2: businessConfig.addressLine2 || '',
        city: businessConfig.city || '',
        state: businessConfig.state || '',
        zipCode: businessConfig.zipCode || '',
        phone: businessConfig.phone || '',
        email: businessConfig.email || '',
        website: businessConfig.website || ''
      });
    }
  }, [businessConfig]);

  const resetUserForm = () => {
    setUserForm(defaultUserForm);
    setUserError('');
  };

  const handleBusinessChange = (field: keyof BusinessFormState, value: string) => {
    setBusinessForm(prev => ({ ...prev, [field]: value }));
  };

  const handleBusinessSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingBusiness(true);
    setBusinessFeedback('');
    try {
      await updateBusinessProfile(businessForm);
      setBusinessFeedback('Datos comerciales actualizados correctamente.');
      setTimeout(() => setBusinessFeedback(''), 4000);
    } catch (error) {
      console.error('Error guardando la configuración del negocio:', error);
      setBusinessFeedback('No se pudieron guardar los datos. Intente nuevamente.');
    } finally {
      setSavingBusiness(false);
    }
  };

  const handleUserFormChange = (field: keyof UserFormState, value: string | boolean) => {
    setUserForm(prev => ({ ...prev, [field]: value }));
  };

  const handleEditUser = (user: UserAccount) => {
    setUserForm({
      id: user.id,
      name: user.name,
      username: user.username,
      password: '',
      role: user.role,
      isActive: user.isActive
    });
    setUserError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteUser = async (user: UserAccount) => {
    if (user.role === 'admin' && activeAdmins.length <= 1) {
      setUserError('Debe existir al menos un administrador activo.');
      return;
    }

    const confirmed = window.confirm(`¿Eliminar el usuario ${user.name}? Esta acción no se puede deshacer.`);
    if (!confirmed) return;

    const success = await removeUserAccount(user.id);
    if (success) {
      setUserFeedback('Usuario eliminado correctamente.');
      setTimeout(() => setUserFeedback(''), 4000);
      if (userForm.id === user.id) {
        resetUserForm();
      }
    } else {
      setUserError('No se pudo eliminar el usuario.');
    }
  };

  const handleToggleActive = async (user: UserAccount) => {
    if (user.role === 'admin' && user.isActive && activeAdmins.length <= 1) {
      setUserError('Necesitas al menos un administrador activo.');
      return;
    }

    setUserBusy(true);
    try {
      await updateUserAccountAction(user.id, { isActive: !user.isActive });
    } catch (error) {
      console.error('Error actualizando estado de usuario:', error);
      setUserError('No se pudo actualizar el estado del usuario.');
    } finally {
      setUserBusy(false);
    }
  };

  const handleUserSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setUserFeedback('');
    setUserError('');

    const normalizedUsername = userForm.username.trim().toLowerCase();
    if (!userForm.name.trim()) {
      setUserError('El nombre es obligatorio.');
      return;
    }
    if (!normalizedUsername) {
      setUserError('El usuario es obligatorio.');
      return;
    }

    const duplicateUsername = users.some(user =>
      user.username.toLowerCase() === normalizedUsername && user.id !== userForm.id
    );
    if (duplicateUsername) {
      setUserError('El nombre de usuario ya está en uso.');
      return;
    }

    setUserBusy(true);

    try {
      if (userForm.id) {
        const editingAdmin = users.find(user => user.id === userForm.id);
        if (editingAdmin && editingAdmin.role === 'admin' && !userForm.isActive && activeAdmins.length <= 1) {
          setUserError('No puedes desactivar al último administrador.');
          setUserBusy(false);
          return;
        }

        const updates: Partial<UserAccount> = {
          name: userForm.name.trim(),
          username: normalizedUsername,
          role: userForm.role,
          isActive: userForm.isActive
        };

        if (userForm.password.trim()) {
          updates.password = userForm.password.trim();
        }

        await updateUserAccountAction(userForm.id, updates);
        setUserFeedback('Usuario actualizado correctamente.');
      } else {
        if (!userForm.password.trim()) {
          setUserError('Defina una contraseña para el nuevo usuario.');
          setUserBusy(false);
          return;
        }

        await createUserAccount({
          name: userForm.name.trim(),
          username: normalizedUsername,
          password: userForm.password.trim(),
          role: userForm.role,
          isActive: userForm.isActive
        });
        setUserFeedback('Usuario creado correctamente.');
      }

      setTimeout(() => setUserFeedback(''), 4000);
      resetUserForm();
    } catch (error) {
      console.error('Error gestionando usuario:', error);
      setUserError('Ocurrió un error guardando el usuario.');
    } finally {
      setUserBusy(false);
    }
  };

  return (
    <div className="space-y-10">
      <section className="bg-white border rounded-lg shadow-sm p-6">
        <div className="flex items-center mb-6">
          <div className="p-3 rounded-md bg-green-100 text-green-700 mr-3">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Datos del negocio</h2>
            <p className="text-sm text-gray-500">Personaliza la identidad del kiosco deportivo y cómo se muestra en el panel.</p>
          </div>
        </div>

        {businessFeedback && (
          <div className="mb-4 flex items-center space-x-2 text-sm text-green-600">
            <CheckCircle2 className="h-4 w-4" />
            <span>{businessFeedback}</span>
          </div>
        )}

        <form onSubmit={handleBusinessSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="col-span-1 md:col-span-2">
            <label className="text-sm font-medium text-gray-700 flex items-center space-x-2">
              <Building2 className="h-4 w-4 text-gray-400" />
              <span>Nombre del negocio</span>
            </label>
            <input
              value={businessForm.businessName}
              onChange={(e) => handleBusinessChange('businessName', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-green-500 focus:ring-2 focus:ring-green-500"
              placeholder="Ej. Kiosco Deportivo Villanueva"
              required
            />
          </div>

          <div className="col-span-1 md:col-span-2">
            <label className="text-sm font-medium text-gray-700 flex items-center space-x-2">
              <Shield className="h-4 w-4 text-gray-400" />
              <span>Lema o frase distintiva</span>
            </label>
            <input
              value={businessForm.tagline}
              onChange={(e) => handleBusinessChange('tagline', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-green-500 focus:ring-2 focus:ring-green-500"
              placeholder="Ej. Energía para cada partido"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 flex items-center space-x-2">
              <MapPin className="h-4 w-4 text-gray-400" />
              <span>Dirección</span>
            </label>
            <input
              value={businessForm.addressLine1}
              onChange={(e) => handleBusinessChange('addressLine1', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-green-500 focus:ring-2 focus:ring-green-500"
              placeholder="Calle y número"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">Complemento</label>
            <input
              value={businessForm.addressLine2}
              onChange={(e) => handleBusinessChange('addressLine2', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-green-500 focus:ring-2 focus:ring-green-500"
              placeholder="Barrio, local, etc."
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">Ciudad</label>
            <input
              value={businessForm.city}
              onChange={(e) => handleBusinessChange('city', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-green-500 focus:ring-2 focus:ring-green-500"
              placeholder="San Benito"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">Provincia</label>
            <input
              value={businessForm.state}
              onChange={(e) => handleBusinessChange('state', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-green-500 focus:ring-2 focus:ring-green-500"
              placeholder="Entre Ríos"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">Código Postal</label>
            <input
              value={businessForm.zipCode}
              onChange={(e) => handleBusinessChange('zipCode', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-green-500 focus:ring-2 focus:ring-green-500"
              placeholder="3107"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 flex items-center space-x-2">
              <Phone className="h-4 w-4 text-gray-400" />
              <span>Teléfono</span>
            </label>
            <input
              value={businessForm.phone}
              onChange={(e) => handleBusinessChange('phone', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-green-500 focus:ring-2 focus:ring-green-500"
              placeholder="+54 9 343 555-0199"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 flex items-center space-x-2">
              <Mail className="h-4 w-4 text-gray-400" />
              <span>Email</span>
            </label>
            <input
              type="email"
              value={businessForm.email}
              onChange={(e) => handleBusinessChange('email', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-green-500 focus:ring-2 focus:ring-green-500"
              placeholder="contacto@mi-negocio.com"
            />
          </div>

          <div className="md:col-span-2">
            <label className="text-sm font-medium text-gray-700 flex items-center space-x-2">
              <Globe className="h-4 w-4 text-gray-400" />
              <span>Sitio web</span>
            </label>
            <input
              value={businessForm.website}
              onChange={(e) => handleBusinessChange('website', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-green-500 focus:ring-2 focus:ring-green-500"
              placeholder="https://mi-negocio.com"
            />
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={savingBusiness}
              className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-md shadow-sm hover:bg-green-700 transition-colors disabled:opacity-50"
            >
              {savingBusiness ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Guardar cambios
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white border rounded-lg shadow-sm p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center">
            <div className="p-3 rounded-md bg-blue-100 text-blue-700 mr-3">
              <UsersIcon className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Usuarios y seguridad</h2>
              <p className="text-sm text-gray-500">Administra perfiles de acceso al kiosco deportivo y credenciales.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetUserForm}
            className="inline-flex items-center text-sm text-blue-600 hover:text-blue-700"
          >
            <RefreshCw className="h-4 w-4 mr-1" />
            Nuevo usuario
          </button>
        </div>

        {userFeedback && (
          <div className="mb-4 flex items-center space-x-2 text-sm text-green-600">
            <CheckCircle2 className="h-4 w-4" />
            <span>{userFeedback}</span>
          </div>
        )}

        {userError && (
          <div className="mb-4 flex items-center space-x-2 text-sm text-red-600">
            <XCircle className="h-4 w-4" />
            <span>{userError}</span>
          </div>
        )}

        <form onSubmit={handleUserSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700">Nombre y apellido</label>
            <input
              value={userForm.name}
              onChange={(e) => handleUserFormChange('name', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500"
              placeholder="Ej. Juan Pérez"
              required
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">Usuario</label>
            <input
              value={userForm.username}
              onChange={(e) => handleUserFormChange('username', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500"
              placeholder="Ej. vendedor"
              required
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 flex items-center space-x-2">
              <Lock className="h-4 w-4 text-gray-400" />
              <span>Contraseña</span>
            </label>
            <input
              type="password"
              value={userForm.password}
              onChange={(e) => handleUserFormChange('password', e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500"
              placeholder={userForm.id ? 'Deja vacío para mantener la actual' : 'Contraseña inicial'}
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">Rol</label>
            <select
              value={userForm.role}
              onChange={(e) => handleUserFormChange('role', e.target.value as UserRole)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500"
            >
              <option value="seller">Usuario vendedor</option>
              <option value="admin">Administrador</option>
            </select>
          </div>

          <div className="md:col-span-2 flex items-center justify-between">
            <label className="inline-flex items-center text-sm text-gray-700">
              <input
                type="checkbox"
                checked={userForm.isActive}
                onChange={(e) => handleUserFormChange('isActive', e.target.checked)}
                className="h-4 w-4 text-blue-600 border-gray-300 rounded"
              />
              <span className="ml-2">Usuario activo</span>
            </label>

            <button
              type="submit"
              disabled={userBusy}
              className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md shadow-sm hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {userForm.id ? (
                <>
                  <Shield className="h-4 w-4 mr-2" />
                  Actualizar usuario
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4 mr-2" />
                  Crear usuario
                </>
              )}
            </button>
          </div>
        </form>

        <div className="mt-8">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Usuarios registrados</h3>
          <div className="space-y-3">
            {users.map(user => (
              <div
                key={user.id}
                className="flex flex-wrap items-center justify-between border border-gray-200 rounded-lg px-4 py-3 bg-gray-50"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900">{user.name}</p>
                  <p className="text-xs text-gray-500">Usuario: {user.username}</p>
                  <p className="text-xs text-gray-500">
                    Rol: {user.role === 'admin' ? 'Administrador' : 'Usuario vendedor'} · {user.isActive ? 'Activo' : 'Inactivo'}
                  </p>
                </div>
                <div className="flex items-center space-x-2 mt-3 sm:mt-0">
                  <button
                    onClick={() => handleEditUser(user)}
                    className="inline-flex items-center px-3 py-1.5 text-sm text-blue-600 border border-blue-200 rounded-md hover:bg-blue-50"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => handleToggleActive(user)}
                    className={`inline-flex items-center px-3 py-1.5 text-sm rounded-md border ${
                      user.isActive
                        ? 'text-yellow-700 border-yellow-200 hover:bg-yellow-50'
                        : 'text-green-700 border-green-200 hover:bg-green-50'
                    }`}
                    disabled={userBusy}
                  >
                    {user.isActive ? 'Desactivar' : 'Activar'}
                  </button>
                  <button
                    onClick={() => handleDeleteUser(user)}
                    className="inline-flex items-center px-3 py-1.5 text-sm text-red-600 border border-red-200 rounded-md hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4 mr-1" />
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
            {users.length === 0 && (
              <div className="border border-dashed border-gray-300 rounded-lg p-6 text-center text-gray-500">
                No hay usuarios registrados todavía.
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="bg-white border rounded-lg shadow-sm p-6">
          <div className="flex items-center mb-4">
            <div className="p-3 rounded-md bg-slate-100 text-slate-700 mr-3">
              <Save className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Backups y seguridad</h2>
              <p className="text-sm text-gray-500">Genera respaldos manuales o configura auto-backup para proteger tus datos.</p>
            </div>
          </div>
          <AutoBackupControls />
        </div>
      </section>
    </div>
  );
};

export default Settings;
