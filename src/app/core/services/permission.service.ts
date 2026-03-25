// src/app/core/services/permission.service.ts
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class PermissionService {

  // Usiamo un Set per memorizzare i permessi unici in modo efficiente
  // e per controlli rapidi (has). Convertiamo tutto in lowercase per consistenza.
  private userPermissions = new Set<string>();

  constructor() { }

  /**
   * Imposta i permessi per l'utente corrente.
   * Questo metodo viene solitamente chiamato da AuthService dopo il login/logout.
   * @param permissions Un array di stringhe che rappresentano i permessi.
   */
  setPermissions(permissions: string[]): void {
    // Svuota i permessi precedenti
    this.userPermissions.clear();
    // Aggiungi i nuovi permessi (convertiti in lowercase)
    if (permissions && permissions.length > 0) {
      permissions.forEach(permission => {
        if (permission) { // Ignora valori nulli o stringhe vuote
          this.userPermissions.add(permission.toLowerCase());
        }
      });
    }
    console.log('PermissionService: Permessi utente aggiornati ->', Array.from(this.userPermissions));
  }

  /**
   * Verifica se l'utente corrente possiede un determinato permesso.
   * @param requiredPermission Il permesso richiesto (stringa).
   * @returns true se l'utente ha il permesso, false altrimenti.
   */
  hasPermission(requiredPermission: string): boolean {
    if (!requiredPermission) {
      return false; // Se non viene richiesto nessun permesso specifico, ritorna false
    }
    // Controlla se il permesso (convertito in lowercase) è presente nel Set
    const hasPerm = this.userPermissions.has(requiredPermission.toLowerCase());
    // console.log(`PermissionService: Verifica '${requiredPermission.toLowerCase()}' -> ${hasPerm}`); // Utile per debug
    return hasPerm;
  }

  /**
   * (Opzionale) Verifica se l'utente ha almeno uno dei permessi richiesti.
   * @param requiredPermissions Array di permessi richiesti.
   * @returns true se l'utente ha almeno uno dei permessi, false altrimenti.
   */
  hasAnyPermission(requiredPermissions: string[]): boolean {
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return false;
    }
    for (const permission of requiredPermissions) {
      if (this.hasPermission(permission)) {
        return true;
      }
    }
    return false;
  }

   /**
   * (Opzionale) Verifica se l'utente ha TUTTI i permessi richiesti.
   * @param requiredPermissions Array di permessi richiesti.
   * @returns true se l'utente ha tutti i permessi, false altrimenti.
   */
  hasAllPermissions(requiredPermissions: string[]): boolean {
     if (!requiredPermissions || requiredPermissions.length === 0) {
      return true; // Se non ne sono richiesti, si considera vero
    }
    for (const permission of requiredPermissions) {
      if (!this.hasPermission(permission)) {
        return false;
      }
    }
    return true;
  }

   /**
   * (Opzionale) Restituisce la lista corrente dei permessi (es. per debug).
   */
  getCurrentPermissions(): string[] {
    return Array.from(this.userPermissions);
  }
}