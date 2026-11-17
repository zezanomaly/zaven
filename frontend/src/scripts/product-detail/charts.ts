import { api } from '../../lib/api';
import { showToast } from '../../lib/toast';
import {
  validateSizeChartPayload,
  type MeasurementCardInput,
  getCurrentProduct,
  setCurrentProduct,
  setCurrentSizeCharts,
  getCurrentCode,
} from './state';
import {
  populateSizeChartTab,
  renderSizeChartMeasurements,
} from './render';

export function initSizeChartActions(): void {
  document.getElementById('btn-save-size-chart')?.addEventListener('click', async () => {
    const currentProduct = getCurrentProduct();
    if (!currentProduct) return;

    const currentCode = getCurrentCode();
    const select = document.getElementById('select-size-chart') as HTMLSelectElement | null;
    const chartId = select?.value ? Number(select.value) : null;

    try {
      await api.updateProduct(currentCode, {
        size_chart_id: chartId,
      });
      showToast('Guía de tallas asociada correctamente a la pieza.', 'success');
      const prod = await api.getProductByCode(currentCode);
      setCurrentProduct(prod);
      renderSizeChartMeasurements(chartId || undefined);
    } catch (err: any) {
      const msg = err?.error?.message || err?.message || 'Error al asociar la guía de tallas.';
      showToast(msg, 'error');
    }
  });

  const sizeChartModal = document.getElementById('modal-size-chart') as HTMLDialogElement | null;
  const btnOpenSizeChartModal = document.getElementById('btn-open-size-chart-modal');
  const btnCloseSizeChartModal = document.getElementById('btn-close-size-chart-modal');
  const btnCancelSizeChartModal = document.getElementById('btn-cancel-size-chart-modal');
  const formCreateSizeChart = document.getElementById('form-create-size-chart') as HTMLFormElement | null;
  const sizeChartModalError = document.getElementById('size-chart-modal-error');

  btnOpenSizeChartModal?.addEventListener('click', () => {
    if (sizeChartModalError) sizeChartModalError.classList.add('hidden');
    formCreateSizeChart?.reset();
    sizeChartModal?.showModal();
  });

  btnCloseSizeChartModal?.addEventListener('click', () => {
    sizeChartModal?.close();
  });

  btnCancelSizeChartModal?.addEventListener('click', () => {
    sizeChartModal?.close();
  });

  formCreateSizeChart?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const currentProduct = getCurrentProduct();
    if (!currentProduct) return;

    const currentCode = getCurrentCode();
    const nameInput = document.getElementById('new-chart-name') as HTMLInputElement | null;
    const tolInput = document.getElementById('new-chart-tolerance') as HTMLInputElement | null;
    const notesInput = document.getElementById('new-chart-notes') as HTMLTextAreaElement | null;
    const submitBtn = formCreateSizeChart.querySelector('button[type="submit"]') as HTMLButtonElement | null;

    const name = nameInput?.value.trim() || '';
    const tolerance = tolInput?.value ? Number(tolInput.value) : null;
    const notes = notesInput?.value.trim() || null;

    const sizes = ['S', 'M', 'L', 'XL'];
    const measurements: MeasurementCardInput[] = sizes.map((size) => {
      const widthVal = Number((document.getElementById(`meas-width-${size}`) as HTMLInputElement)?.value);
      const lengthVal = Number((document.getElementById(`meas-length-${size}`) as HTMLInputElement)?.value);
      return {
        size_code: size,
        width_cm: widthVal,
        length_cm: lengthVal,
      };
    });

    const validation = validateSizeChartPayload(name, measurements);
    if (!validation.valid) {
      if (sizeChartModalError) {
        sizeChartModalError.textContent = validation.error || 'Verifique las medidas.';
        sizeChartModalError.classList.remove('hidden');
      } else {
        showToast(validation.error || 'Verifique las medidas.', 'warning');
      }
      return;
    }

    if (submitBtn) submitBtn.disabled = true;

    try {
      const newChart = await api.createSizeChart({
        name,
        tolerance_cm: tolerance,
        notes,
        measurements,
      });

      await api.updateProduct(currentCode, {
        size_chart_id: newChart.id,
      });

      const charts = await api.getSizeCharts();
      setCurrentSizeCharts(charts);
      populateSizeChartTab();

      const select = document.getElementById('select-size-chart') as HTMLSelectElement | null;
      if (select) {
        select.value = String(newChart.id);
      }
      renderSizeChartMeasurements(newChart.id);

      const prod = await api.getProductByCode(currentCode);
      setCurrentProduct(prod);
      showToast(`Plantilla "${newChart.name}" creada y vinculada con éxito.`, 'success');
      sizeChartModal?.close();
    } catch (err: any) {
      const msg = err?.error?.message || err?.message || 'Error al registrar la plantilla de tallas.';
      if (sizeChartModalError) {
        sizeChartModalError.textContent = msg;
        sizeChartModalError.classList.remove('hidden');
      } else {
        showToast(msg, 'error');
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}
