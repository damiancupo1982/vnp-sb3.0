import React, { useEffect, useMemo, useState } from 'react';
import { Shield, Eye, EyeOff, X, UserCircle2 } from 'lucide-react';
import { useStore } from '../store/useStore';

const AdminLogin: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [error, setError] = useState('');
  const { users, login } = useStore();

  const activeUsers = useMemo(() => users.filter(user => user.isActive), [users]);
  const selectedUser = activeUsers.find(user => user.id === selectedUserId) || null;

  useEffect(() => {
    if (isOpen && activeUsers.length > 0 && !selectedUserId) {
      setSelectedUserId(activeUsers[0].id);
    }
  }, [isOpen, activeUsers, selectedUserId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedUser) {
      setError('Seleccione un usuario');
      return;
    }

    const result = await login(selectedUser.username, password);
    if (!result.success) {
      setError(result.message || 'No se pudo iniciar sesión');

      const audioError = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmsgBTuRsqSF');
      audioError.play().catch(() => {});
      setTimeout(() => setError(''), 3000);
      return;
    }

    const audioOk = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmsgBTuRsqSF');
    audioOk.play().catch(() => {});

    setIsOpen(false);
    setPassword('');
    setError('');
  };

  const handleClose = () => {
    setIsOpen(false);
    setPassword('');
    setError('');
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center px-3 py-2 border border-green-300 rounded-md text-sm font-medium text-green-700 bg-green-50 hover:bg-green-100 transition-colors"
      >
        <Shield className="h-4 w-4 mr-1.5" />
        Iniciar sesión
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-black bg-opacity-50" onClick={handleClose} />

          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white rounded-lg shadow-xl">
            <div className="flex items-center justify-between p-4 border-b">
              <div className="flex items-center">
                <Shield className="h-6 w-6 text-green-600 mr-2" />
                <h2 className="text-lg font-semibold text-gray-900">Acceso al sistema</h2>
              </div>
              <button
                onClick={handleClose}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Usuario
                </label>
                <div className="relative">
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full appearance-none pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    <option value="" disabled>
                      Seleccione un usuario activo
                    </option>
                    {activeUsers.map(user => (
                      <option key={user.id} value={user.id}>
                        {user.name} ({user.role === 'admin' ? 'Administrador' : 'Vendedor'})
                      </option>
                    ))}
                  </select>
                  <UserCircle2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                </div>
                {activeUsers.length === 0 && (
                  <p className="mt-2 text-sm text-red-600">
                    No hay usuarios activos. Cree un usuario desde Configuración.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`w-full px-3 py-2 pr-10 border rounded-md focus:outline-none focus:ring-2 transition-colors ${
                      error
                        ? 'border-red-300 focus:ring-red-500'
                        : 'border-gray-300 focus:ring-green-500'
                    }`}
                    placeholder="Ingrese la contraseña"
                    autoFocus
                    disabled={activeUsers.length === 0}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {selectedUser && (
                  <p className="mt-2 text-xs text-gray-500">
                    Rol: <strong>{selectedUser.role === 'admin' ? 'Administrador' : 'Usuario Vendedor'}</strong>
                  </p>
                )}
                {error && (
                  <p className="mt-2 text-sm text-red-600 flex items-center">
                    <span className="w-4 h-4 rounded-full bg-red-100 flex items-center justify-center mr-2">
                      !
                    </span>
                    {error}
                  </p>
                )}
              </div>

              <div className="bg-green-50 border border-green-200 rounded-md p-3 text-xs text-green-700">
                <p>
                  Contraseña por defecto para administradores: <strong>2580</strong>.
                </p>
                <p className="mt-1">
                  Puede actualizar las credenciales desde el módulo de Configuración.
                </p>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!password || activeUsers.length === 0}
                  className="flex items-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Shield className="h-4 w-4 mr-2" />
                  Acceder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default AdminLogin;