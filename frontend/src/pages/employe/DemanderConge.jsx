import { useState, useEffect } from 'react';
import { getMonProfil } from '../../services/employeService';
import { getSolde } from '../../services/demandeCongeService';
import api from '../../services/api';
// 1- calculer le nombre de jours entre deux dates
function calculerNbJours(dateDebut, dateFin) {
  if (!dateDebut || !dateFin) return 0;
  const debut = new Date(dateDebut);
  const fin = new Date(dateFin);
  const diff = Math.floor((fin - debut) / (1000 * 60 * 60 * 24)) + 1;
  return diff > 0 ? diff : 0;
}

function aujourdHuiStr() {
  return new Date().toISOString().split('T')[0];
}

function DemanderConge({ onClose, onSuccess }) {
  const [profil, setProfil] = useState(null);
  const [typesConge, setTypesConge] = useState([]);
  const [solde, setSolde] = useState(null);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(false);
  const [fichier, setFichier] = useState(null);

  const [formData, setFormData] = useState({
    typeCongeId: '',
    dateDebut: '',
    dateFin: '',
    motif: '',
    adresseConge: '',
    telephoneConge: '',
  });

  useEffect(() => {
    // Charger le profil et les types de congé
    async function charger() {
      try {
        // Charger le profil et les types de congé en parallèle
        const [profilData, typesRes] = await Promise.all([
          getMonProfil(),
          api.get('/types-conge'),
        ]);
        setProfil(profilData);
        setTypesConge(typesRes.data);
      } catch (err) {
        setErreur('Impossible de charger votre profil');
      }
    }
    charger();
  }, []);
// Charger le solde de congé lorsque le type de congé change
  useEffect(() => {
    async function chargerSolde() {
      if (!formData.typeCongeId) {
        setSolde(null);
        return;
      }
      try {
        // Charger le solde de congé pour le type sélectionné
        const data = await getSolde(formData.typeCongeId);
        setSolde(data);
      } catch (err) {
        setSolde(null);
      }
    }
    chargerSolde();
  }, [formData.typeCongeId]);
// Mettre à jour le formulaire lorsque l'utilisateur change un champ
  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      // Si la date de fin devient antérieure à la nouvelle date de début, on la réinitialise
      if (name === 'dateDebut' && prev.dateFin && value > prev.dateFin) {
        next.dateFin = '';
      }
      return next;
    });
  }

  const nbJours = calculerNbJours(formData.dateDebut, formData.dateFin);

  async function handleSubmit(e) {
    e.preventDefault();
    setErreur('');

    if (formData.dateDebut < aujourdHuiStr()) {
      setErreur('La date de début ne peut pas être antérieure à aujourd\'hui.');
      return;
    }
    if (formData.dateFin < formData.dateDebut) {
      setErreur('La date de fin doit être après la date de début.');
      return;
    }

    if (solde && !solde.illimite && nbJours > solde.restant) {
      setErreur(`Solde insuffisant : il vous reste ${solde.restant} jour(s), vous demandez ${nbJours} jour(s).`);
      return;
    }

    setChargement(true);

    try {
      // Préparer les données du formulaire pour l'envoi sous forme de FormData 
      const donnees = new FormData();
      // Ajouter les champs du typr de conge 
      donnees.append('typeCongeId', formData.typeCongeId);
      // Ajouter les champs du date de debut et de fin
      donnees.append('dateDebut', formData.dateDebut);
      donnees.append('dateFin', formData.dateFin);
      donnees.append('motif', formData.motif);
      donnees.append('adresseConge', formData.adresseConge);
      donnees.append('telephoneConge', formData.telephoneConge);
      if (fichier) donnees.append('pieceJustificative', fichier);

      await api.post('/demandes-conge', donnees, {
        // multipart en utilise lorsque en veux envoyer un fichier et form data pour envoyer les autres champs du formulaire
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      onSuccess();
      onClose();
    } catch (err) {
      setErreur(err.response?.data?.message || 'Erreur lors de la création de la demande');
    } finally {
      setChargement(false);
    }
  }

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
      style={{ background: 'rgba(15, 23, 42, 0.5)', zIndex: 1050 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-white"
        style={{
          borderRadius: '16px',
          width: '600px',
          maxWidth: '92vw',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 20px 60px rgba(0,0,0,0.25)',
        }}
      >
        <div
          className="d-flex justify-content-between align-items-center p-4 border-bottom"
          style={{ borderColor: 'var(--cpg-border)' }}
        >
          <h5 className="fw-bold mb-0">Nouvelle demande de congé</h5>
          <button onClick={onClose} className="btn btn-sm p-0 text-muted" style={{ fontSize: '20px', lineHeight: 1 }}>
            <i className="bi bi-x-lg"></i>
          </button>
        </div>

        <div className="p-4">
          {profil && (
            <div
              className="mb-4 p-3 rounded"
              style={{ background: 'var(--cpg-primary-light)', border: '1px solid var(--cpg-border)' }}
            >
              <div className="d-flex align-items-center gap-2 mb-3">
                <i className="bi bi-person-badge fs-5" style={{ color: 'var(--cpg-primary)' }}></i>
                <span className="fw-semibold small text-uppercase" style={{ color: 'var(--cpg-primary)', letterSpacing: '0.03em' }}>
                  Informations du demandeur
                </span>
              </div>
              <table className="table table-borderless mb-0" style={{ fontSize: '14px' }}>
                <tbody>
                  <tr>
                    <td className="text-muted py-1" style={{ width: '140px' }}>Matricule</td>
                    <td className="fw-semibold py-1">{profil.matricule}</td>
                    <td className="text-muted py-1" style={{ width: '140px' }}>Poste</td>
                    <td className="fw-semibold py-1">{profil.poste}</td>
                  </tr>
                  <tr>
                    <td className="text-muted py-1">Nom complet</td>
                    <td className="fw-semibold py-1">{profil.prenom} {profil.nom}</td>
                    <td className="text-muted py-1">Service</td>
                    <td className="fw-semibold py-1">{profil.service_nom}</td>
                  </tr>
                  <tr>
                    <td className="text-muted py-1">Département</td>
                    <td className="fw-semibold py-1" colSpan={3}>{profil.departement_nom}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Type de congé</label>
              <select name="typeCongeId" value={formData.typeCongeId} onChange={handleChange} required className="form-select">
                <option value="">-- Sélectionner --</option>
                {typesConge.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nom} ({t.nb_jours_par_an === null ? 'illimité' : `${t.nb_jours_par_an} j/an`})
                  </option>
                ))}
              </select>
              {typesConge.length === 0 && (
                <small className="text-muted">Aucun type de congé disponible pour le moment. Contactez les Ressources Humaines.</small>
              )}
            </div>

            {solde && !solde.illimite && (
              <div className={`alert py-2 small mb-3 ${nbJours > solde.restant ? 'alert-danger' : 'alert-info'}`}>
                <i className={`bi ${nbJours > solde.restant ? 'bi-exclamation-triangle' : 'bi-info-circle'} me-1`}></i>
                Solde disponible : <strong>{solde.restant}</strong> jour(s) sur {solde.total}
                {' '}({solde.utilises} déjà utilisé(s) cette année)
              </div>
            )}
            {solde && solde.illimite && (
              <div className="alert alert-info py-2 small mb-3">
                <i className="bi bi-info-circle me-1"></i>Ce type de congé est illimité.
              </div>
            )}

            <div className="row">
              <div className="col-md-6 mb-3">
                <label className="form-label small fw-semibold">Date de début</label>
                <input
                  type="date"
                  name="dateDebut"
                  value={formData.dateDebut}
                  onChange={handleChange}
                  min={aujourdHuiStr()}
                  required
                  className="form-control"
                />
              </div>
              <div className="col-md-6 mb-3">
                <label className="form-label small fw-semibold">Date de fin</label>
                <input
                  type="date"
                  name="dateFin"
                  value={formData.dateFin}
                  onChange={handleChange}
                  min={formData.dateDebut || aujourdHuiStr()}
                  required
                  className="form-control"
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Nombre de jours</label>
              <input
                type="text"
                value={nbJours > 0 ? `${nbJours} jour(s)` : '—'}
                disabled
                className={`form-control ${solde && !solde.illimite && nbJours > solde.restant ? 'border-danger text-danger' : ''}`}
              />
              <small className="text-muted">Calcul automatique</small>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Motif</label>
              <textarea name="motif" value={formData.motif} onChange={handleChange} className="form-control" rows={3} />
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Pièce justificative (optionnel)</label>
              <input type="file" onChange={(e) => setFichier(e.target.files[0])} className="form-control" accept=".pdf,.jpg,.jpeg,.png" />
            </div>

            <div className="row">
              <div className="col-md-6 mb-3">
                <label className="form-label small fw-semibold">Adresse pendant le congé</label>
                <input type="text" name="adresseConge" value={formData.adresseConge} onChange={handleChange} className="form-control" />
              </div>
              <div className="col-md-6 mb-3">
                <label className="form-label small fw-semibold">Téléphone</label>
                <input type="tel" name="telephoneConge" value={formData.telephoneConge} onChange={handleChange} className="form-control" />
              </div>
            </div>

            {erreur && <div className="alert alert-danger py-2 small">{erreur}</div>}

            <div className="d-flex gap-2">
              <button
                type="submit"
                disabled={chargement || (solde && !solde.illimite && nbJours > solde.restant)}
                className="btn btn-cpg-primary px-4"
              >
                {chargement ? 'Envoi...' : 'Envoyer'}
              </button>
              <button type="button" onClick={onClose} className="btn btn-outline-secondary">
                Annuler
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default DemanderConge;